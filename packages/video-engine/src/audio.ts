import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execFileAsync = promisify(execFile);

export interface AudioExtractionOptions {
  sampleRate?: number; // default 16000 Hz for Whisper
  channels?: number;   // default 1 (mono)
  bitrate?: string;    // default 64k
}

export async function extractAudioForTranscription(
  videoPath: string,
  outputPath: string,
  options: AudioExtractionOptions = {}
): Promise<string> {
  const sampleRate = options.sampleRate || 16000;
  const channels = options.channels || 1;
  const bitrate = options.bitrate || '64k';

  // Ensure output directory exists
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const args = [
    '-y',
    '-i', videoPath,
    '-vn', // no video
    '-acodec', 'libmp3lame',
    '-ar', sampleRate.toString(),
    '-ac', channels.toString(),
    '-b:a', bitrate,
    outputPath
  ];

  try {
    await execFileAsync('ffmpeg', args);
    return outputPath;
  } catch (error: any) {
    throw new Error(`Failed to extract audio with FFmpeg: ${error.message}`);
  }
}

