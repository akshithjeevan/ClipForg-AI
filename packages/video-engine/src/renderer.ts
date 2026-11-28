import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';
import { AspectRatio, ICaptionSettings, ITranscriptSegment } from '@clipforge/shared-types';
import { calculateReframeFilter } from './reframe';
import { generateAssSubtitles } from './subtitles';
import { extractVideoMetadata } from './metadata';

const execFileAsync = promisify(execFile);

export interface RenderClipOptions {
  videoPath: string;
  outputPath: string;
  startTime: number;
  endTime: number;
  aspectRatio: AspectRatio;
  cropPosition?: number;
  captionSettings?: ICaptionSettings;
  transcriptSegments?: ITranscriptSegment[];
  quality?: '720p' | '1080p';
  onProgress?: (percent: number) => void;
}

/**
 * Escapes file paths for FFmpeg complex filter expressions.
 * In Windows, backslashes and colons must be escaped properly for libass.
 */
function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:');
}

export async function renderClip(options: RenderClipOptions): Promise<string> {
  const {
    videoPath,
    outputPath,
    startTime,
    endTime,
    aspectRatio = '9:16',
    cropPosition = 50,
    captionSettings,
    transcriptSegments = [],
  } = options;

  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const metadata = await extractVideoMetadata(videoPath);
  const reframe = calculateReframeFilter(metadata.width, metadata.height, aspectRatio, cropPosition);

  let filterGraph = `${reframe.filterGraph},eq=contrast=1.04:saturation=1.08`;

  // Generate and burn subtitles / hook banner if enabled
  let assFilePath: string | null = null;
  const hasSpeechCaptions = Boolean(captionSettings && captionSettings.enabled && transcriptSegments.length > 0);
  const hasHookOverlay = Boolean(captionSettings && captionSettings.showHookOverlay && captionSettings.hookText?.trim());
  if (captionSettings && (hasSpeechCaptions || hasHookOverlay)) {
    assFilePath = path.join(outDir, `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.ass`);
    generateAssSubtitles(transcriptSegments, startTime, endTime, assFilePath, captionSettings);
    const escapedAss = escapeFilterPath(assFilePath);
    filterGraph += `,subtitles='${escapedAss}'`;
  }

  const duration = Math.max(0.5, endTime - startTime);

  const baseInputArgs = [
    '-nostdin',
    '-y',
    '-ss', startTime.toString(),
    '-t', duration.toString(),
    '-i', videoPath,
    '-vf', filterGraph,
  ];

  const audioAndMuxArgs = [
    '-map_metadata', '-1',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-c:a', 'aac',
    '-b:a', '320k', // Studio audio fidelity
    '-ar', '48000',
    '-movflags', '+faststart',
    outputPath,
  ];

  // Try NVIDIA NVENC GPU encoding first (5-10x faster on GTX/RTX GPUs), fall back to fast CPU libx264
  const nvencArgs = [
    ...baseInputArgs,
    '-c:v', 'h264_nvenc',
    '-preset', 'p4',
    '-rc', 'vbr',
    '-cq', '17',
    '-b:v', '0',
    '-profile:v', 'high',
    '-level', '4.2',
    '-pix_fmt', 'yuv420p',
    ...audioAndMuxArgs,
  ];

  const cpuArgs = [
    ...baseInputArgs,
    '-c:v', 'libx264',
    '-preset', 'superfast',
    '-crf', '17', // Visually lossless master quality
    '-profile:v', 'high',
    '-level', '4.2',
    '-pix_fmt', 'yuv420p',
    ...audioAndMuxArgs,
  ];

  try {
    try {
      await execFileAsync('ffmpeg', nvencArgs);
    } catch {
      await execFileAsync('ffmpeg', cpuArgs);
    }
    return outputPath;
  } catch (error: any) {
    throw new Error(`FFmpeg rendering failed: ${error.message}`);
  } finally {
    // Clean up temporary ASS file
    if (assFilePath && fs.existsSync(assFilePath)) {
      try {
        fs.unlinkSync(assFilePath);
      } catch {}
    }
  }
}

