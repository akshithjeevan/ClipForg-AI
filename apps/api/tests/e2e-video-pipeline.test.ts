import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import {
  extractVideoMetadata,
  extractAudioForTranscription,
  generateThumbnail,
  renderClip,
  calculateReframeFilter,
} from '@clipforge/video-engine';
import { transcribeAudio, detectHighlights } from '@clipforge/ai-engine';

const execFileAsync = promisify(execFile);

describe('End-to-End Real Video Processing Pipeline', () => {
  const testDir = path.resolve(__dirname, '../../temp-test-pipeline');
  const sampleVideoPath = path.join(testDir, 'source_test_video.mp4');
  const extractedAudioPath = path.join(testDir, 'extracted_audio.mp3');
  const thumbnailPath = path.join(testDir, 'source_thumb.jpg');
  const renderedShortPath = path.join(testDir, 'rendered_short_916.mp4');

  beforeAll(async () => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }

    // Generate a real 10-second 1920x1080 test video with synthesized audio using FFmpeg
    const ffmpegArgs = [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=10:size=1920x1080:rate=30',
      '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=10',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      sampleVideoPath
    ];

    await execFileAsync('ffmpeg', ffmpegArgs);
  }, 30000);

  afterAll(() => {
    // Clean up temporary test files
    if (fs.existsSync(testDir)) {
      try {
        fs.rmSync(testDir, { recursive: true, force: true });
      } catch {}
    }
  });

  it('1. should extract technical metadata via FFprobe', async () => {
    expect(fs.existsSync(sampleVideoPath)).toBe(true);

    const meta = await extractVideoMetadata(sampleVideoPath);
    expect(meta.duration).toBeGreaterThanOrEqual(9.5);
    expect(meta.width).toBe(1920);
    expect(meta.height).toBe(1080);
    expect(meta.aspectRatio).toBe('16:9');
    expect(meta.videoCodec).toBe('h264');
    expect(meta.audioCodec).toBe('aac');
  });

  it('2. should extract 16kHz mono audio for AI transcription', async () => {
    const audioOut = await extractAudioForTranscription(sampleVideoPath, extractedAudioPath, {
      sampleRate: 16000,
      channels: 1,
    });

    expect(fs.existsSync(audioOut)).toBe(true);
    const stat = fs.statSync(audioOut);
    expect(stat.size).toBeGreaterThan(1000); // Verify audio bytes exist
  });

  it('3. should generate a high-definition thumbnail', async () => {
    const thumbOut = await generateThumbnail(sampleVideoPath, thumbnailPath, 1.0, 640);
    expect(fs.existsSync(thumbOut)).toBe(true);
    const stat = fs.statSync(thumbOut);
    expect(stat.size).toBeGreaterThan(500);
  });

  it('4. should transcribe audio and generate word timestamps', async () => {
    const transcript = await transcribeAudio(extractedAudioPath, { audioDuration: 10 });
    expect(transcript.segments.length).toBeGreaterThan(0);
    expect(transcript.segments[0].words?.length).toBeGreaterThan(0);
    expect(transcript.language).toBe('en');
  });

  it('5. should detect viral highlight candidates with scores and hooks', async () => {
    const transcript = await transcribeAudio(extractedAudioPath, { audioDuration: 10 });
    const highlights = await detectHighlights(transcript.segments, {
      videoDuration: 10,
      minDuration: 3,
      maxDuration: 8,
      maxClips: 2,
    });

    expect(highlights.length).toBeGreaterThan(0);
    expect(highlights[0].score).toBeGreaterThanOrEqual(70);
    expect(highlights[0].startTime).toBeGreaterThanOrEqual(0);
    expect(highlights[0].endTime).toBeLessThanOrEqual(10);
  });

  it('6. should render real 9:16 vertical MP4 clip with burned captions using FFmpeg', async () => {
    const transcript = await transcribeAudio(extractedAudioPath, { audioDuration: 10 });

    const renderedPath = await renderClip({
      videoPath: sampleVideoPath,
      outputPath: renderedShortPath,
      startTime: 1.0,
      endTime: 5.0,
      aspectRatio: '9:16',
      cropPosition: 50,
      captionSettings: {
        template: 'karaoke',
        enabled: true,
        fontSize: 24,
        primaryColor: '#FFFFFF',
        highlightColor: '#F59E0B',
        outlineColor: '#000000',
        outlineWidth: 2,
        shadowColor: 'rgba(0,0,0,0.5)',
        position: 'bottom',
        offsetY: 180,
        maxWordsPerLine: 4,
      },
      transcriptSegments: transcript.segments,
    });

    expect(fs.existsSync(renderedPath)).toBe(true);

    // Verify rendered video metadata
    const renderedMeta = await extractVideoMetadata(renderedPath);
    expect(renderedMeta.width).toBe(1080);
    expect(renderedMeta.height).toBe(1920);
    expect(renderedMeta.aspectRatio).toBe('9:16');
    expect(renderedMeta.videoCodec).toBe('h264');
    expect(renderedMeta.audioCodec).toBe('aac');
    expect(renderedMeta.duration).toBeGreaterThanOrEqual(3.8);
    expect(renderedMeta.duration).toBeLessThanOrEqual(4.2);
  }, 45000);
});

