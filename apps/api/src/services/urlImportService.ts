import { URL } from 'url';
import dns from 'dns/promises';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { Ytdl } from '@distube/ytdl-core';

const execFileAsync = promisify(execFile);

export interface DownloadedMedia {
  filePath: string;
  title: string;
  duration?: number;
  originalFileName: string;
}

export interface VideoUrlInfo {
  title: string;
  duration: number;
  thumbnailUrl?: string;
  sourceType: 'youtube' | 'direct';
}

export interface YouTubeStreamSession {
  title: string;
  duration: number;
  originalFileName: string;
  audioPath: string;
  videoStreamUrl: string;
  width: number;
  height: number;
  frameRate: number;
  videoCodec?: string;
  audioCodec?: string;
  thumbnailUrl?: string;
}

/**
 * Validates, sanitizes, and downloads video URLs.
 * - Protects against SSRF (blocks internal IPs, localhost, metadata endpoints).
 * - Downloads public platform videos (YouTube) with video + audio stream muxing via FFmpeg.
 * - Downloads direct media files (.mp4, .mov, .webm, etc.).
 */
export class UrlImportService {
  private static BLOCKED_HOSTS = [
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    '169.254.169.254', // AWS/GCP instance metadata
    'metadata.google.internal',
  ];

  public static isYouTubeUrl(urlString: string): boolean {
    try {
      const parsed = new URL(urlString);
      const hostname = parsed.hostname.toLowerCase();
      return (
        hostname === 'youtube.com' ||
        hostname === 'www.youtube.com' ||
        hostname === 'm.youtube.com' ||
        hostname === 'youtu.be'
      );
    } catch {
      return false;
    }
  }

  public static async validateUrl(urlString: string): Promise<{ valid: boolean; reason?: string }> {
    try {
      const parsed = new URL(urlString);

      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return { valid: false, reason: 'Only HTTP and HTTPS protocols are supported' };
      }

      const hostname = parsed.hostname.toLowerCase();

      if (this.BLOCKED_HOSTS.includes(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
        return { valid: false, reason: 'Access to internal or private addresses is strictly blocked' };
      }

      // Resolve DNS to verify IP is public
      const addresses = await dns.lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (this.isPrivateIP(addr.address)) {
          return { valid: false, reason: 'Resolved host points to a private network address' };
        }
      }

      return { valid: true };
    } catch (err: any) {
      return { valid: false, reason: `Invalid URL format: ${err.message}` };
    }
  }

  private static isPrivateIP(ip: string): boolean {
    const parts = ip.split('.').map(Number);
    if (parts.length === 4) {
      if (parts[0] === 10) return true;
      if (parts[0] === 127) return true;
      if (parts[0] === 169 && parts[1] === 254) return true;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
      if (parts[0] === 192 && parts[1] === 168) return true;
    }
    if (ip === '::1' || ip.startsWith('fe80:')) return true;
    return false;
  }

  /**
   * Fast info inspection (under 2 seconds) without downloading media bytes.
   */
  public static async getVideoInfo(urlString: string): Promise<VideoUrlInfo> {
    if (this.isYouTubeUrl(urlString)) {
      const ytdl = new Ytdl();
      let info;
      try {
        info = await ytdl.getInfo(urlString);
      } catch (err: any) {
        throw new Error(`Unable to access YouTube video: ${err.message || 'This video is unavailable or restricted'}`);
      }

      const title = info.videoDetails?.title || 'YouTube Video';
      const duration = Number(info.videoDetails?.lengthSeconds) || 0;
      const thumbnails = info.videoDetails?.thumbnails || [];
      const thumbnailUrl = thumbnails.length > 0 ? thumbnails[thumbnails.length - 1].url : undefined;

      return {
        title,
        duration,
        thumbnailUrl,
        sourceType: 'youtube',
      };
    }

    const parsed = new URL(urlString);
    const baseName = path.basename(parsed.pathname, path.extname(parsed.pathname)) || 'Imported Video';
    const cleanTitle = baseName.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    return {
      title: cleanTitle,
      duration: 0,
      sourceType: 'direct',
    };
  }

  /**
   * Fast Audio-First YouTube preparation:
   * Downloads ONLY the audio track (2-50MB instead of multi-GB 4K video)
   * and returns the direct highest-quality video stream URL for segment-only fetching later.
   */
  public static async prepareYouTubeStream(
    urlString: string,
    audioTargetDir: string,
    onProgress?: (percent: number) => void
  ): Promise<YouTubeStreamSession> {
    if (!fs.existsSync(audioTargetDir)) {
      fs.mkdirSync(audioTargetDir, { recursive: true });
    }

    const ytdl = new Ytdl();
    let info;
    try {
      info = await ytdl.getInfo(urlString);
    } catch (err: any) {
      throw new Error(`Unable to access YouTube video: ${err.message || 'Video is private, restricted, or unavailable'}`);
    }

    const title = info.videoDetails?.title || 'YouTube Video';
    const duration = Number(info.videoDetails?.lengthSeconds) || 0;
    const safeTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 60) || 'youtube_video';
    const thumbnails = info.videoDetails?.thumbnails || [];
    const thumbnailUrl = thumbnails.length > 0 ? thumbnails[thumbnails.length - 1].url : undefined;

    // Select Full HD (1080p) first for 1:1 native clarity with 1080x1920 Shorts & 4x faster segment fetch than 4K
    const videoFormat =
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio && f.container === 'mp4' && (f.height || 0) <= 1080)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio && (f.height || 0) <= 1080)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo)
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

    // Select highest fidelity English/default audio stream (avoid foreign-language auto-dubs)
    const audioOnlyFormats = info.formats.filter((f) => f.hasAudio && !f.hasVideo);
    const preferredAudioFormats = audioOnlyFormats.filter((f: any) => {
      const trackId = f.audioTrack?.id || '';
      return trackId.startsWith('en') || f.audioTrack?.audioIsDefault === true || !f.audioTrack;
    });
    const audioFormat =
      (preferredAudioFormats.length > 0 ? preferredAudioFormats : audioOnlyFormats)
        .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))[0] ||
      info.formats.find((f) => f.hasAudio);

    if (!videoFormat || !audioFormat || !videoFormat.url) {
      throw new Error('Could not find compatible video or audio streams for this YouTube video.');
    }

    const uniqueId = uuidv4().slice(0, 8);
    const audioPath = path.join(audioTargetDir, `yt_audio_${Date.now()}_${uniqueId}.m4a`);
    const aStream = ytdl.download(urlString, { format: audioFormat });
    const aFile = fs.createWriteStream(audioPath);

    let downloadedBytes = 0;
    const totalBytes = Number(audioFormat.contentLength || 0);

    aStream.on('data', (chunk) => {
      downloadedBytes += chunk.length;
      if (totalBytes > 0 && onProgress) {
        onProgress(Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)));
      }
    });

    await new Promise<void>((resolve, reject) => {
      aStream.pipe(aFile);
      aFile.on('finish', () => resolve());
      aStream.on('error', reject);
      aFile.on('error', reject);
    });

    if (onProgress) onProgress(100);

    return {
      title,
      duration,
      originalFileName: `${safeTitle}.mp4`,
      audioPath,
      videoStreamUrl: videoFormat.url,
      width: videoFormat.width || 1920,
      height: videoFormat.height || 1080,
      frameRate: videoFormat.fps || 30,
      videoCodec: videoFormat.codecs || 'h264',
      audioCodec: audioFormat.codecs || 'aac',
      thumbnailUrl,
    };
  }

  /**
   * Smart Segment Download:
   * Fetches ONLY the requested [startTime, endTime] window from the high-res YouTube stream
   * using FFmpeg HTTP range seeking, avoiding multi-GB full-video downloads.
   */
  public static async downloadYouTubeSegment(
    videoStreamUrl: string,
    audioPath: string,
    startTime: number,
    endTime: number,
    outputPath: string
  ): Promise<string> {
    const outDir = path.dirname(outputPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    const duration = Math.max(1, endTime - startTime);

    await execFileAsync('ffmpeg', [
      '-nostdin',
      '-y',
      '-ss', startTime.toString(),
      '-t', duration.toString(),
      '-i', videoStreamUrl,
      '-ss', startTime.toString(),
      '-t', duration.toString(),
      '-i', audioPath,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '320k',
      '-shortest',
      outputPath,
    ]);

    return outputPath;
  }

  public static async getYouTubeVideoStreamUrl(urlString: string): Promise<string> {
    const ytdl = new Ytdl();
    const info = await ytdl.getInfo(urlString);
    const videoFormat =
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio && f.container === 'mp4' && (f.height || 0) <= 1080)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio && (f.height || 0) <= 1080)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo)
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

    if (!videoFormat || !videoFormat.url) {
      throw new Error('Could not resolve video stream URL');
    }
    return videoFormat.url;
  }

  public static async downloadMedia(
    urlString: string,
    targetDir: string,
    onProgress?: (percent: number) => void
  ): Promise<DownloadedMedia> {
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    if (this.isYouTubeUrl(urlString)) {
      return this.downloadYouTubeVideo(urlString, targetDir, onProgress);
    }

    return this.downloadDirectMedia(urlString, targetDir, onProgress);
  }

  private static async downloadYouTubeVideo(
    urlString: string,
    targetDir: string,
    onProgress?: (percent: number) => void
  ): Promise<DownloadedMedia> {
    const ytdl = new Ytdl();
    let info;
    try {
      info = await ytdl.getInfo(urlString);
    } catch (err: any) {
      throw new Error(`Unable to access YouTube video: ${err.message || 'Video is private, restricted, or unavailable'}`);
    }

    const title = info.videoDetails?.title || 'YouTube Video';
    const duration = Number(info.videoDetails?.lengthSeconds) || 0;
    const safeTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 60) || 'youtube_video';
    const uniqueId = uuidv4().slice(0, 8);
    const finalFilename = `yt_${Date.now()}_${uniqueId}.mp4`;
    const finalPath = path.join(targetDir, finalFilename);

    // Maximum clarity selection: Select the absolute highest resolution & quality available (4K, 1440p, 1080p)
    const videoFormat =
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio && f.container === 'mp4')
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo && !f.hasAudio)
        .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0] ||
      info.formats
        .filter((f) => f.hasVideo)
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];

    // Highest fidelity studio audio track
    const audioFormat =
      info.formats
        .filter((f) => f.hasAudio && !f.hasVideo)
        .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))[0] ||
      info.formats.find((f) => f.hasAudio);

    if (!videoFormat || !audioFormat) {
      throw new Error('Could not find compatible video or audio streams for this YouTube video.');
    }

    const tmpVideoPath = path.join(targetDir, `temp_v_${uniqueId}.mp4`);
    const tmpAudioPath = path.join(targetDir, `temp_a_${uniqueId}.m4a`);

    try {
      const vStream = ytdl.download(urlString, { format: videoFormat });
      const aStream = ytdl.download(urlString, { format: audioFormat });

      const vFile = fs.createWriteStream(tmpVideoPath);
      const aFile = fs.createWriteStream(tmpAudioPath);

      let downloadedVBytes = 0;
      const totalVBytes = Number(videoFormat.contentLength || 0);

      vStream.on('data', (chunk) => {
        downloadedVBytes += chunk.length;
        if (totalVBytes > 0 && onProgress) {
          const pct = Math.min(99, Math.round((downloadedVBytes / totalVBytes) * 100));
          onProgress(pct);
        }
      });

      const vPromise = new Promise<void>((resolve, reject) => {
        vStream.pipe(vFile);
        vFile.on('finish', () => resolve());
        vStream.on('error', reject);
        vFile.on('error', reject);
      });

      const aPromise = new Promise<void>((resolve, reject) => {
        aStream.pipe(aFile);
        aFile.on('finish', () => resolve());
        aStream.on('error', reject);
        aFile.on('error', reject);
      });

      await Promise.all([vPromise, aPromise]);

      if (onProgress) onProgress(100);

      // Mux streams using FFmpeg
      await execFileAsync('ffmpeg', [
        '-y',
        '-i', tmpVideoPath,
        '-i', tmpAudioPath,
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '320k',
        '-shortest',
        finalPath,
      ]);
    } finally {
      if (fs.existsSync(tmpVideoPath)) {
        try { fs.unlinkSync(tmpVideoPath); } catch {}
      }
      if (fs.existsSync(tmpAudioPath)) {
        try { fs.unlinkSync(tmpAudioPath); } catch {}
      }
    }

    return {
      filePath: finalPath,
      title,
      duration,
      originalFileName: `${safeTitle}.mp4`,
    };
  }

  private static async downloadDirectMedia(
    urlString: string,
    targetDir: string,
    onProgress?: (percent: number) => void
  ): Promise<DownloadedMedia> {
    const parsed = new URL(urlString);
    const urlPath = parsed.pathname;
    const rawExt = path.extname(urlPath).toLowerCase();
    const ext = ['.mp4', '.mov', '.webm', '.mkv'].includes(rawExt) ? rawExt : '.mp4';
    const baseName = path.basename(urlPath, rawExt) || 'imported_video';
    const uniqueId = uuidv4().slice(0, 8);
    const finalFilename = `direct_${Date.now()}_${uniqueId}${ext}`;
    const finalPath = path.join(targetDir, finalFilename);

    const response = await fetch(urlString);
    if (!response.ok) {
      throw new Error(`Failed to fetch media file: HTTP ${response.status} ${response.statusText}`);
    }

    const fileStream = fs.createWriteStream(finalPath);
    if (!response.body) {
      throw new Error('Video stream was empty from direct URL');
    }

    const totalBytes = Number(response.headers.get('content-length') || 0);
    let downloadedBytes = 0;

    const { Readable } = await import('stream');
    const nodeStream = Readable.fromWeb(response.body as any);

    nodeStream.on('data', (chunk) => {
      downloadedBytes += chunk.length;
      if (totalBytes > 0 && onProgress) {
        onProgress(Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)));
      }
    });

    await new Promise<void>((resolve, reject) => {
      nodeStream.pipe(fileStream);
      fileStream.on('finish', () => resolve());
      nodeStream.on('error', reject);
      fileStream.on('error', reject);
    });

    if (onProgress) onProgress(100);

    const cleanTitle = baseName
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    return {
      filePath: finalPath,
      title: cleanTitle || 'Direct Video Link',
      originalFileName: `${baseName}${ext}`,
    };
  }
}
