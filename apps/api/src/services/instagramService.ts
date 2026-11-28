import fs from 'fs';
import path from 'path';
import { ClipModel } from '../models/Clip';
import { AppStateModel } from '../models/AppState';

export interface InstagramConfig {
  accessToken: string;
  accountId: string;
  username: string;
  publicUrl: string;
  autoPost: boolean;
  dailySafeLimit: number;
  spacingMinutes: number;
}

export interface ScheduledReelItem {
  clipId: string;
  userId: string;
  scheduledAt: number;
  status: 'pending' | 'posted' | 'failed';
  error?: string;
}

const CONFIG_FILE = path.resolve(process.cwd(), 'storage', 'instagram_config.json');
const PUBLISH_LOG_FILE = path.resolve(process.cwd(), 'storage', 'instagram_publish_log.json');
const SCHEDULE_FILE = path.resolve(process.cwd(), 'storage', 'instagram_schedule.json');

export class InstagramService {
  private static schedulerStarted = false;
  private static processingQueue = false;

  private static persistToDb(key: string, value: any): void {
    AppStateModel.findOneAndUpdate({ key }, { value }, { upsert: true }).catch(() => {});
  }

  public static async syncFromDatabase(): Promise<void> {
    try {
      const pairs: Array<{ key: string; file: string }> = [
        { key: 'instagram_config', file: CONFIG_FILE },
        { key: 'instagram_publish_log', file: PUBLISH_LOG_FILE },
        { key: 'instagram_schedule', file: SCHEDULE_FILE },
      ];
      for (const { key, file } of pairs) {
        if (!fs.existsSync(file)) {
          const doc = await AppStateModel.findOne({ key }).lean();
          if (doc && doc.value !== undefined) {
            const dir = path.dirname(file);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(file, JSON.stringify(doc.value, null, 2), 'utf-8');
          }
        }
      }
    } catch (err: any) {
      console.warn(`[Instagram] DB state sync warning: ${err.message}`);
    }
  }

  private static loadSchedule(): ScheduledReelItem[] {
    if (!fs.existsSync(SCHEDULE_FILE)) return [];
    try {
      const arr = JSON.parse(fs.readFileSync(SCHEDULE_FILE, 'utf-8'));
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  private static saveSchedule(items: ScheduledReelItem[]): void {
    const dir = path.dirname(SCHEDULE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // Keep pending items + last 30 completed/failed items
    const pruned = items.filter((i) => i.status === 'pending').concat(
      items.filter((i) => i.status !== 'pending').slice(-30)
    );
    fs.writeFileSync(SCHEDULE_FILE, JSON.stringify(pruned, null, 2), 'utf-8');
    this.persistToDb('instagram_schedule', pruned);
  }

  public static getScheduledClipIds(): Set<string> {
    const schedule = this.loadSchedule();
    return new Set(schedule.map((s) => s.clipId));
  }

  public static removeScheduledByClipIds(clipIds: string[]): void {
    if (clipIds.length === 0) return;
    const idSet = new Set(clipIds);
    const schedule = this.loadSchedule();
    const filtered = schedule.filter((s) => !(s.status === 'pending' && idSet.has(s.clipId)));
    if (filtered.length !== schedule.length) {
      this.saveSchedule(filtered);
    }
  }

  public static enqueueAutoPost(clipIds: string[], userId: string): ScheduledReelItem[] {
    const cfg = this.loadConfig();
    const quota = this.getDailyQuotaStatus();
    const spacingMs = (cfg.spacingMinutes || 90) * 60 * 1000;
    const schedule = this.loadSchedule();
    const existingPending = schedule.filter((s) => s.status === 'pending');

    // Never queue more than remaining daily safe quota
    const availableSlots = Math.max(0, quota.remainingToday - existingPending.length);
    const toQueue = clipIds.slice(0, availableSlots);
    if (toQueue.length === 0) return [];

    const publishLog = this.loadPublishLog();
    const lastPublishedAt = publishLog.length > 0 ? Math.max(...publishLog) : 0;
    const lastPendingAt = existingPending.length > 0 ? Math.max(...existingPending.map((p) => p.scheduledAt)) : 0;
    let nextTime = Math.max(
      Date.now(),
      lastPublishedAt > 0 ? lastPublishedAt + spacingMs : 0,
      lastPendingAt > 0 ? lastPendingAt + spacingMs : 0
    );

    const added: ScheduledReelItem[] = [];
    for (const clipId of toQueue) {
      if (schedule.some((s) => s.clipId === clipId && s.status === 'pending')) continue;
      const item: ScheduledReelItem = {
        clipId,
        userId,
        scheduledAt: nextTime,
        status: 'pending',
      };
      schedule.push(item);
      added.push(item);
      nextTime += spacingMs;
    }

    this.saveSchedule(schedule);
    console.log(`[Instagram] Queued ${added.length} Reel(s) spaced ${cfg.spacingMinutes}m apart.`);
    return added;
  }

  public static startScheduler(): void {
    if (this.schedulerStarted) return;
    this.schedulerStarted = true;

    const tick = async () => {
      if (this.processingQueue) return;
      this.processingQueue = true;
      try {
        const schedule = this.loadSchedule();
        const now = Date.now();
        const due = schedule.find((s) => s.status === 'pending' && s.scheduledAt <= now);
        if (!due) return;

        const quota = this.getDailyQuotaStatus();
        if (quota.remainingToday <= 0) return;

        try {
          await this.publishReel(due.clipId, due.userId);
          due.status = 'posted';
          delete due.error;
        } catch (err: any) {
          const msg = String(err.message || '');
          const retryCount = (due as any).retryCount || 0;
          if (retryCount < 2 && (msg.includes('2207077') || msg.includes('not available') || msg.includes('fetch'))) {
            (due as any).retryCount = retryCount + 1;
            due.scheduledAt = Date.now() + 2 * 60 * 1000; // Retry in 2 mins
            due.error = `Retrying (${retryCount + 1}/2): ${msg}`;
            console.warn(`[Instagram] Transient error on ${due.clipId}, retrying in 2m: ${msg}`);
          } else {
            due.status = 'failed';
            due.error = msg;
            console.warn(`[Instagram] Scheduled Reel ${due.clipId} failed: ${msg}`);
          }
        }
        this.saveSchedule(schedule);
      } finally {
        this.processingQueue = false;
      }
    };

    setInterval(tick, 30_000);
    setTimeout(tick, 5_000);
  }
  private static loadPublishLog(): number[] {
    if (!fs.existsSync(PUBLISH_LOG_FILE)) return [];
    try {
      const arr = JSON.parse(fs.readFileSync(PUBLISH_LOG_FILE, 'utf-8'));
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      return Array.isArray(arr) ? arr.filter((ts) => typeof ts === 'number' && ts > cutoff) : [];
    } catch {
      return [];
    }
  }

  private static recordPublish(): void {
    const dir = path.dirname(PUBLISH_LOG_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const log = this.loadPublishLog();
    log.push(Date.now());
    fs.writeFileSync(PUBLISH_LOG_FILE, JSON.stringify(log, null, 2), 'utf-8');
    this.persistToDb('instagram_publish_log', log);
  }

  public static getDailyQuotaStatus() {
    const cfg = this.loadConfig();
    const usedToday = this.loadPublishLog().length;
    const queuedToday = this.loadSchedule().filter((s) => s.status === 'pending').length;
    const safeDailyLimit = Math.min(10, Math.max(1, cfg.dailySafeLimit || 10));
    const remainingToday = Math.max(0, safeDailyLimit - usedToday);
    const availableAutoSlots = Math.max(0, remainingToday - queuedToday);
    return {
      usedToday,
      queuedToday,
      safeDailyLimit,
      remainingToday,
      availableAutoSlots,
    };
  }

  private static loadConfig(): InstagramConfig {
    let saved: Partial<InstagramConfig> = {};
    if (fs.existsSync(CONFIG_FILE)) {
      try {
        saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      } catch {}
    }

    // Always read latest PUBLIC_API_URL from .env in case sync-tunnel.ps1 updated it after API boot
    let liveEnvPublicUrl = '';
    const envFilePath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envFilePath)) {
      try {
        const envRaw = fs.readFileSync(envFilePath, 'utf-8');
        const match = envRaw.match(/^PUBLIC_API_URL=(.+)$/m);
        if (match && match[1]) liveEnvPublicUrl = match[1].trim();
      } catch {}
    }

    return {
      accessToken: saved.accessToken || process.env.INSTAGRAM_ACCESS_TOKEN || '',
      accountId: saved.accountId || process.env.INSTAGRAM_ACCOUNT_ID || '',
      username: saved.username || process.env.INSTAGRAM_USERNAME || '',
      publicUrl: liveEnvPublicUrl || saved.publicUrl || process.env.PUBLIC_API_URL || '',
      autoPost: typeof saved.autoPost === 'boolean'
        ? saved.autoPost
        : process.env.AUTO_POST_INSTAGRAM === 'true',
      dailySafeLimit: typeof saved.dailySafeLimit === 'number'
        ? Math.min(10, Math.max(1, saved.dailySafeLimit))
        : 10,
      spacingMinutes: typeof saved.spacingMinutes === 'number'
        ? Math.min(240, Math.max(15, saved.spacingMinutes))
        : 90,
    };
  }

  private static saveConfig(config: InstagramConfig): void {
    const dir = path.dirname(CONFIG_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
    this.persistToDb('instagram_config', config);
  }

  public static isAutoPostEnabled(): boolean {
    const cfg = this.loadConfig();
    return Boolean(cfg.autoPost && cfg.accessToken && cfg.accountId && cfg.publicUrl);
  }

  public static async getStatus() {
    const cfg = this.loadConfig();
    const connected = Boolean(cfg.accessToken && cfg.accountId);
    let profilePictureUrl: string | undefined;
    let metaQuotaUsage: number | undefined;
    let metaQuotaTotal: number | undefined;

    if (connected) {
      try {
        const [profileRes, limitRes] = await Promise.all([
          fetch(`https://graph.facebook.com/v21.0/${cfg.accountId}?fields=id,username,profile_picture_url&access_token=${encodeURIComponent(cfg.accessToken)}`),
          fetch(`https://graph.facebook.com/v21.0/${cfg.accountId}/content_publishing_limit?fields=config,quota_usage&access_token=${encodeURIComponent(cfg.accessToken)}`),
        ]);
        if (profileRes.ok) {
          const data: any = await profileRes.json();
          if (data.username) cfg.username = data.username;
          profilePictureUrl = data.profile_picture_url;
        }
        if (limitRes.ok) {
          const limitData: any = await limitRes.json();
          const entry = limitData?.data?.[0];
          if (entry) {
            metaQuotaUsage = entry.quota_usage;
            metaQuotaTotal = entry.config?.quota_total;
          }
        }
      } catch {}
    }

    const quota = this.getDailyQuotaStatus();
    const pendingQueue = this.loadSchedule().filter((s) => s.status === 'pending');
    return {
      connected,
      accountId: cfg.accountId,
      username: cfg.username,
      profilePictureUrl,
      publicUrl: cfg.publicUrl,
      autoPost: cfg.autoPost,
      spacingMinutes: cfg.spacingMinutes,
      queuedCount: pendingQueue.length,
      nextScheduledAt: pendingQueue.length > 0 ? Math.min(...pendingQueue.map((p) => p.scheduledAt)) : null,
      ...quota,
      metaQuotaUsage,
      metaQuotaTotal,
    };
  }

  public static async updateConfig(updates: Partial<InstagramConfig>) {
    const current = this.loadConfig();
    const next: InstagramConfig = {
      ...current,
      ...(updates.accessToken !== undefined ? { accessToken: updates.accessToken.trim() } : {}),
      ...(updates.accountId !== undefined ? { accountId: updates.accountId.trim() } : {}),
      ...(updates.username !== undefined ? { username: updates.username.trim() } : {}),
      ...(updates.publicUrl !== undefined ? { publicUrl: updates.publicUrl.trim().replace(/\/+$/, '') } : {}),
      ...(typeof updates.autoPost === 'boolean' ? { autoPost: updates.autoPost } : {}),
      ...(typeof updates.dailySafeLimit === 'number'
        ? { dailySafeLimit: Math.min(10, Math.max(1, updates.dailySafeLimit)) }
        : {}),
      ...(typeof updates.spacingMinutes === 'number'
        ? { spacingMinutes: Math.min(240, Math.max(15, updates.spacingMinutes)) }
        : {}),
    };

    if (next.accessToken && next.accountId) {
      const verifyRes = await fetch(
        `https://graph.facebook.com/v21.0/${next.accountId}?fields=id,username&access_token=${encodeURIComponent(next.accessToken)}`
      );
      if (!verifyRes.ok) {
        const errData: any = await verifyRes.json().catch(() => ({}));
        throw new Error(errData?.error?.message || 'Invalid Instagram Account ID or Access Token');
      }
      const data: any = await verifyRes.json();
      if (data.username) next.username = data.username;
    }

    this.saveConfig(next);
    return this.getStatus();
  }

  private static resolvePublicVideoUrl(outputUrl: string, publicBaseUrl: string): string {
    const cleanBase = publicBaseUrl.replace(/\/+$/, '');
    if (!cleanBase || !cleanBase.startsWith('https://')) {
      throw new Error('A public HTTPS URL (e.g. Cloudflare Tunnel) is required in Settings for Instagram to download your video.');
    }

    if (outputUrl.startsWith('https://') && !outputUrl.includes('localhost') && !outputUrl.includes('127.0.0.1')) {
      return outputUrl;
    }

    const storageIdx = outputUrl.indexOf('/storage/');
    if (storageIdx !== -1) {
      return `${cleanBase}${outputUrl.slice(storageIdx)}`;
    }
    throw new Error('Clip does not have a valid storage URL');
  }

  public static async publishReel(clipId: string, userId?: string, customCaption?: string) {
    const cfg = this.loadConfig();
    if (!cfg.accessToken || !cfg.accountId) {
      throw new Error('Instagram account is not connected. Configure it in Settings.');
    }

    const query: any = { _id: clipId };
    if (userId) query.userId = userId;
    const clip = await ClipModel.findOne(query);
    if (!clip || !clip.outputUrl) {
      throw new Error('Clip not found or video is not rendered yet.');
    }

    const videoUrl = this.resolvePublicVideoUrl(clip.outputUrl, cfg.publicUrl);
    const caption = (customCaption || (clip as any).reelsCaption || `${clip.hook || clip.title}\n\n#Reels #InstagramReels #Trending`).trim();

    // Step 1: Create Reels media container
    const createRes = await fetch(`https://graph.facebook.com/v21.0/${cfg.accountId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        media_type: 'REELS',
        video_url: videoUrl,
        caption,
        share_to_feed: 'true',
        access_token: cfg.accessToken,
      }),
    });

    const createData: any = await createRes.json();
    if (!createRes.ok || !createData.id) {
      throw new Error(createData?.error?.message || 'Failed to create Instagram Reel container');
    }

    const creationId = createData.id;

    // Step 2: Poll container status until FINISHED (up to 4 minutes for 100MB+ HD Reels)
    let isFinished = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      await new Promise((r) => setTimeout(r, 4000));
      const statusRes = await fetch(
        `https://graph.facebook.com/v21.0/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(cfg.accessToken)}`
      );
      const statusData: any = await statusRes.json();
      if (statusData.status_code === 'FINISHED') {
        isFinished = true;
        break;
      }
      if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
        throw new Error(`Instagram video processing failed: ${statusData.status || statusData.status_code}`);
      }
    }

    if (!isFinished) {
      throw new Error('Instagram is still processing this video (>4 mins). Please retry posting this clip.');
    }

    // Step 3: Publish Reel (with retry for Meta's propagation delay right after FINISHED)
    let publishData: any = null;
    for (let pubAttempt = 0; pubAttempt < 4; pubAttempt++) {
      const publishRes = await fetch(`https://graph.facebook.com/v21.0/${cfg.accountId}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          creation_id: creationId,
          access_token: cfg.accessToken,
        }),
      });
      publishData = await publishRes.json();
      if (publishRes.ok && publishData.id) {
        break;
      }
      const errMsg = String(publishData?.error?.message || '');
      if (pubAttempt < 3 && errMsg.toLowerCase().includes('not available')) {
        await new Promise((r) => setTimeout(r, 4000));
        continue;
      }
      throw new Error(errMsg || 'Failed to publish Instagram Reel');
    }

    if (!publishData?.id) {
      throw new Error('Failed to publish Instagram Reel');
    }

    // Step 4: Fetch permalink
    let permalink: string | undefined;
    try {
      const linkRes = await fetch(
        `https://graph.facebook.com/v21.0/${publishData.id}?fields=permalink&access_token=${encodeURIComponent(cfg.accessToken)}`
      );
      if (linkRes.ok) {
        const linkData: any = await linkRes.json();
        permalink = linkData.permalink;
      }
    } catch {}

    this.recordPublish();
    console.log(`[Instagram] Published Reel ${publishData.id} to @${cfg.username || cfg.accountId}`);

    return {
      mediaId: publishData.id,
      permalink,
      username: cfg.username,
    };
  }
}

