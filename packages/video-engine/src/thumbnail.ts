import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execFileAsync = promisify(execFile);

export async function generateThumbnail(
  videoPath: string,
  outputPath: string,
  timestampSeconds: number = 1.0,
  width: number = 640
): Promise<string> {
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const args = [
    '-y',
    '-ss', timestampSeconds.toString(),
    '-i', videoPath,
    '-vframes', '1',
    '-vf', `scale=${width}:-1`,
    '-q:v', '2',
    outputPath
  ];

  try {
    await execFileAsync('ffmpeg', args);
    return outputPath;
  } catch (error: any) {
    throw new Error(`Failed to generate thumbnail with FFmpeg: ${error.message}`);
  }
}

