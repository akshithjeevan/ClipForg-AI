import { execFile } from 'child_process';
import { promisify } from 'util';
import { IVideoMetadata } from '@clipforge/shared-types';

const execFileAsync = promisify(execFile);

export async function extractVideoMetadata(videoPath: string): Promise<IVideoMetadata> {
  const args = [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    videoPath
  ];

  try {
    const { stdout } = await execFileAsync('ffprobe', args, { maxBuffer: 10 * 1024 * 1024 });
    const info = JSON.parse(stdout);

    const videoStream = info.streams?.find((s: any) => s.codec_type === 'video');
    const audioStream = info.streams?.find((s: any) => s.codec_type === 'audio');

    const duration = parseFloat(info.format?.duration || videoStream?.duration || '0');
    const width = parseInt(videoStream?.width || '0', 10);
    const height = parseInt(videoStream?.height || '0', 10);
    const fileSize = parseInt(info.format?.size || '0', 10);

    // Frame rate parsing: "30/1" or "29.97"
    let frameRate = 30;
    if (videoStream?.r_frame_rate) {
      const parts = videoStream.r_frame_rate.split('/');
      if (parts.length === 2 && parseInt(parts[1], 10) !== 0) {
        frameRate = Math.round(parseInt(parts[0], 10) / parseInt(parts[1], 10));
      } else {
        frameRate = Math.round(parseFloat(videoStream.r_frame_rate)) || 30;
      }
    }

    const videoCodec = videoStream?.codec_name || 'unknown';
    const audioCodec = audioStream?.codec_name || 'none';

    // Aspect ratio calculation
    let aspectRatio = '16:9';
    if (width > 0 && height > 0) {
      const ratio = width / height;
      if (Math.abs(ratio - 16 / 9) < 0.1) aspectRatio = '16:9';
      else if (Math.abs(ratio - 9 / 16) < 0.1) aspectRatio = '9:16';
      else if (Math.abs(ratio - 1) < 0.1) aspectRatio = '1:1';
      else if (Math.abs(ratio - 4 / 5) < 0.1) aspectRatio = '4:5';
      else aspectRatio = `${width}:${height}`;
    }

    return {
      duration,
      width,
      height,
      frameRate,
      videoCodec,
      audioCodec,
      fileSize,
      aspectRatio,
    };
  } catch (error: any) {
    throw new Error(`FFprobe failed to extract metadata: ${error.message}`);
  }
}

