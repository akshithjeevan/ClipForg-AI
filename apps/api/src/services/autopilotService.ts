import ytSearch from 'yt-search';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { ProjectModel } from '../models/Project';
import { VideoModel } from '../models/Video';
import { ClipModel } from '../models/Clip';
import { AppStateModel } from '../models/AppState';
import { pipelineService } from './pipelineService';
import { InstagramService } from './instagramService';
import { UrlImportService } from './urlImportService';
import { STORAGE_DIRS } from '../config/storage';

const execFileAsync = promisify(execFile);
const AUTOPILOT_STATE_FILE = path.resolve(process.cwd(), 'storage', 'autopilot_state.json');

export interface AutopilotDaemonState {
  enabled: boolean;
  userId: string;
  topic: string;
  targetReels: number;
  autoPost: boolean;
  creativeCommonsOnly: boolean;
  startedAt: number;
  lastCycleAt?: number;
  lastStatus?: string;
}

export interface DiscoveredVideo {
  videoId: string;
  url: string;
  title: string;
  durationSeconds: number;
  timestamp: string;
  thumbnail: string;
  author: string;
  views: number;
}

export class AutopilotService {
  private static daemonStarted = false;
  private static isRunningCycle = false;

  private static loadState(): AutopilotDaemonState | null {
    if (!fs.existsSync(AUTOPILOT_STATE_FILE)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTOPILOT_STATE_FILE, 'utf-8'));
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private static saveState(state: AutopilotDaemonState): void {
    const dir = path.dirname(AUTOPILOT_STATE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(AUTOPILOT_STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
    AppStateModel.findOneAndUpdate({ key: 'autopilot_state' }, { value: state }, { upsert: true }).catch(() => {});
  }

  public static async syncFromDatabase(): Promise<void> {
    try {
      if (!fs.existsSync(AUTOPILOT_STATE_FILE)) {
        const doc = await AppStateModel.findOne({ key: 'autopilot_state' }).lean();
        if (doc && doc.value) {
          const dir = path.dirname(AUTOPILOT_STATE_FILE);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(AUTOPILOT_STATE_FILE, JSON.stringify(doc.value, null, 2), 'utf-8');
        }
      }
    } catch (err: any) {
      console.warn(`[Autopilot 24x7] DB state sync warning: ${err.message}`);
    }
  }

  private static updateStatus(lastStatus: string): void {
    const state = this.loadState();
    if (!state) return;
    state.lastStatus = lastStatus;
    state.lastCycleAt = Date.now();
    this.saveState(state);
  }

  public static getDaemonStatus() {
    const state = this.loadState();
    if (!state) {
      return { enabled: false, isRunningCycle: this.isRunningCycle };
    }
    return { ...state, isRunningCycle: this.isRunningCycle };
  }

  public static stopAutopilot() {
    const state = this.loadState();
    if (state) {
      state.enabled = false;
      state.lastStatus = 'Stopped by user';
      state.lastCycleAt = Date.now();
      this.saveState(state);
    }
    console.log('[Autopilot 24x7] Stopped by user.');
    return this.getDaemonStatus();
  }

  public static startDaemon(): void {
    if (this.daemonStarted) return;
    this.daemonStarted = true;
    setInterval(() => {
      this.runDaemonCycle().catch((err) => {
        console.error(`[Autopilot 24x7] Cycle error: ${err.message}`);
      });
    }, 60_000);
    setTimeout(() => {
      this.runDaemonCycle().catch((err) => {
        console.error(`[Autopilot 24x7] Initial cycle error: ${err.message}`);
      });
    }, 8_000);
  }
  /**
   * Discovers public YouTube videos matching a topic (excluding Shorts < 60s and duplicates).
   */
  public static async searchTopicVideos(
    topic: string,
    userId: string,
    maxVideos = 8,
    creativeCommonsOnly = false
  ): Promise<DiscoveredVideo[]> {
    const query = creativeCommonsOnly ? `${topic.trim()} creative commons` : topic.trim();
    const res = await ytSearch(query);
    const videos = res.videos || [];

    const existingVideos = await VideoModel.find({
      userId: new mongoose.Types.ObjectId(userId),
    }).select('url');
    const existingUrls = new Set(existingVideos.map((v) => v.url));

    const results: DiscoveredVideo[] = [];
    for (const v of videos) {
      if (!v.url || existingUrls.has(v.url)) continue;
      const secs = v.seconds || 0;
      if (secs < 60 || secs > 10800) continue;

      results.push({
        videoId: v.videoId,
        url: v.url,
        title: v.title,
        durationSeconds: secs,
        timestamp: v.timestamp,
        thumbnail: v.thumbnail || v.image || '',
        author: v.author?.name || 'YouTube Creator',
        views: v.views || 0,
      });

      if (results.length >= maxVideos) break;
    }

    return results;
  }

  /**
   * 24x7 Continuous Topic Auto-Pilot:
   * - Persists the topic and settings to storage/autopilot_state.json.
   * - Continuously fills available daily slots (max 10 Reels per rolling 24h, 1.5h gap).
   * - When a batch of 10 finishes and new 24h slots open up, automatically searches YouTube
   *   for fresh videos on the same topic, clips them, and queues them 1 by 1 until stopped.
   */
  public static async launchAutopilot(options: {
    userId: string;
    topic: string;
    targetReels?: number;
    autoPost?: boolean;
    creativeCommonsOnly?: boolean;
  }) {
    const {
      userId,
      topic,
      targetReels = 10,
      autoPost = true,
      creativeCommonsOnly = false,
    } = options;

    const requestedTarget = Math.min(10, Math.max(1, targetReels));
    const quota = InstagramService.getDailyQuotaStatus();

    const state: AutopilotDaemonState = {
      enabled: true,
      userId,
      topic: topic.trim(),
      targetReels: requestedTarget,
      autoPost,
      creativeCommonsOnly,
      startedAt: Date.now(),
      lastCycleAt: Date.now(),
      lastStatus:
        autoPost && quota.availableAutoSlots <= 0
          ? `24x7 Active — Daily 10-Reel limit reached (${quota.usedToday} posted, ${quota.queuedToday} queued). Waiting for next 24h slot...`
          : `24x7 Active — Discovering videos for "${topic.trim()}"...`,
    };
    this.saveState(state);

    // Kick off a cycle immediately in the background
    this.runDaemonCycle().catch((err) => {
      console.error(`[Autopilot 24x7] Launch cycle error: ${err.message}`);
    });

    const recentAutopilot = await ProjectModel.find({
      userId: new mongoose.Types.ObjectId(userId),
      description: /^Topic Auto-Pilot:/,
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('_id title status clipsCount thumbnailUrl duration');

    return {
      topic: state.topic,
      quota,
      daemon: this.getDaemonStatus(),
      targetSlots: autoPost ? Math.min(requestedTarget, quota.availableAutoSlots) : requestedTarget,
      projects: recentAutopilot.map((p) => ({
        id: p._id.toString(),
        title: p.title,
        url: '',
        thumbnail: p.thumbnailUrl || '',
        duration: p.status === 'ready' ? `${p.clipsCount || 0} clips ready` : p.status,
        willAutoPost: autoPost,
      })),
    };
  }

  public static async runDaemonCycle(): Promise<void> {
    if (this.isRunningCycle) return;
    const state = this.loadState();
    if (!state || !state.enabled) return;

    this.isRunningCycle = true;
    try {
      const { userId, topic, targetReels, autoPost, creativeCommonsOnly } = state;

      if (autoPost) {
        let quota = InstagramService.getDailyQuotaStatus();
        if (quota.availableAutoSlots <= 0) {
          this.updateStatus(
            `24x7 Active — ${quota.usedToday} posted, ${quota.queuedToday} queued. Waiting for next 24h slot...`
          );
          return;
        }

        // 1. First reuse any unqueued ready clips from earlier Auto-Pilot projects
        const scheduledIds = InstagramService.getScheduledClipIds();
        const autopilotProjects = await ProjectModel.find({
          userId: new mongoose.Types.ObjectId(userId),
          description: /^Topic Auto-Pilot:/,
          status: 'ready',
        })
          .sort({ createdAt: -1 })
          .limit(20)
          .select('_id');

        if (autopilotProjects.length > 0) {
          const projectIds = autopilotProjects.map((p) => p._id);
          const readyClips = await ClipModel.find({
            projectId: { $in: projectIds },
            outputUrl: { $exists: true, $ne: '' },
          }).sort({ score: -1 });

          const unqueued = readyClips.filter((c) => !scheduledIds.has(c._id.toString()));
          if (unqueued.length > 0) {
            const toQueue = unqueued.slice(0, Math.min(targetReels, quota.availableAutoSlots));
            const queued = InstagramService.enqueueAutoPost(
              toQueue.map((c) => c._id.toString()),
              userId
            );
            if (queued.length > 0) {
              console.log(`[Autopilot 24x7] Queued ${queued.length} existing Auto-Pilot clip(s).`);
            }
          }
        }

        quota = InstagramService.getDailyQuotaStatus();
        if (quota.availableAutoSlots <= 0) {
          this.updateStatus(
            `24x7 Active — Queue full (${quota.usedToday} posted, ${quota.queuedToday} queued). Posting 1 by 1 every 1.5h.`
          );
          return;
        }
      }

      // 2. Discover new YouTube videos and generate clips until slots are filled or stopped
      let remainingTarget = autoPost
        ? Math.min(targetReels, InstagramService.getDailyQuotaStatus().availableAutoSlots)
        : 1;
      if (remainingTarget <= 0) return;

      this.updateStatus(`24x7 Active — Searching YouTube for "${topic}"...`);
      const candidates = await this.searchTopicVideos(topic, userId, 12, creativeCommonsOnly);
      if (candidates.length === 0) {
        this.updateStatus(`24x7 Active — No new videos found for "${topic}". Will check again shortly.`);
        return;
      }

      for (let idx = 0; idx < candidates.length && remainingTarget > 0; idx++) {
        // Re-check if user clicked Stop before starting next video
        if (!this.loadState()?.enabled) break;

        const item = candidates[idx];
        const wmCheck = await this.checkVideoForWatermark(item.url);
        if (wmCheck.hasWatermark) {
          console.log(`[Autopilot 24x7] Skipping watermarked Video "${item.title}": ${wmCheck.reason}`);
          continue;
        }

        const nextProject = await ProjectModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          title: item.title,
          description: `Topic Auto-Pilot: ${topic}`,
          sourceType: 'url',
          sourceUrl: item.url,
          thumbnailUrl: item.thumbnail,
          duration: item.durationSeconds,
          status: 'processing',
          clipsCount: 0,
        });
        const projectId = nextProject._id.toString();

        this.updateStatus(`24x7 Active — Processing "${item.title}"...`);
        console.log(`[Autopilot 24x7] Processing "${item.title}" (need ${remainingTarget} more shorts)...`);
        const generatedCount = await pipelineService.runUrlPipeline(
          item.url,
          projectId,
          userId,
          false,
          true
        );

        if (generatedCount > 0 && autoPost) {
          const clips = await ClipModel.find({
            projectId: new mongoose.Types.ObjectId(projectId),
            outputUrl: { $exists: true, $ne: '' },
          }).sort({ score: -1 });

          const liveSlots = InstagramService.getDailyQuotaStatus().availableAutoSlots;
          const countToQueue = Math.min(remainingTarget, liveSlots, clips.length);
          if (countToQueue > 0) {
            const queued = InstagramService.enqueueAutoPost(
              clips.slice(0, countToQueue).map((c) => c._id.toString()),
              userId
            );
            remainingTarget -= queued.length;
          } else {
            remainingTarget = 0;
          }
        } else if (generatedCount > 0 && !autoPost) {
          remainingTarget -= generatedCount;
        }

        console.log(`[Autopilot 24x7] Finished "${item.title}" (${generatedCount} clips). Remaining target: ${remainingTarget}`);
      }

      if (this.loadState()?.enabled) {
        const finalQuota = InstagramService.getDailyQuotaStatus();
        this.updateStatus(
          `24x7 Active — ${finalQuota.usedToday} posted, ${finalQuota.queuedToday} queued. Monitoring continuously.`
        );
      }
    } finally {
      this.isRunningCycle = false;
    }
  }

  /**
   * Samples 1 frame from the YouTube video stream and uses Gemini 2.5 Flash Vision
   * to detect overlaid channel watermarks, logos, or creator branding.
   */
  public static async checkVideoForWatermark(
    videoUrl: string
  ): Promise<{ hasWatermark: boolean; reason?: string }> {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) return { hasWatermark: false };

    const tmpFrame = path.join(STORAGE_DIRS.temp, `wm_check_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`);
    try {
      const streamUrl = await UrlImportService.getYouTubeVideoStreamUrl(videoUrl);
      await execFileAsync('ffmpeg', [
        '-nostdin',
        '-y',
        '-ss', '25',
        '-i', streamUrl,
        '-frames:v', '1',
        '-vf', 'scale=960:-1',
        '-q:v', '4',
        tmpFrame,
      ]);

      if (!fs.existsSync(tmpFrame)) return { hasWatermark: false };
      const base64Img = fs.readFileSync(tmpFrame).toString('base64');

      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: 'Inspect this video frame. Does it have an overlaid YouTube/TikTok channel watermark, creator logo in any corner, or overlaid channel name text (like a creator handle at the bottom or corner)? Do NOT count normal in-game HUD/road signs/subtitles as watermarks. Reply ONLY JSON: {"hasWatermark": true or false, "reason": "short reason"}',
                  },
                  {
                    inlineData: {
                      mimeType: 'image/jpeg',
                      data: base64Img,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) return { hasWatermark: false };
      const data: any = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const match = rawText.match(/\{[\s\S]*\}/);
      if (!match) return { hasWatermark: false };
      const parsed = JSON.parse(match[0]);
      return {
        hasWatermark: Boolean(parsed.hasWatermark),
        reason: parsed.reason ? String(parsed.reason) : undefined,
      };
    } catch {
      return { hasWatermark: false };
    } finally {
      if (fs.existsSync(tmpFrame)) {
        try { fs.unlinkSync(tmpFrame); } catch {}
      }
    }
  }
}
