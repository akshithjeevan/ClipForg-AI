import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { ITranscript, ITranscriptSegment, IWordTimestamp } from '@clipforge/shared-types';

const execFileAsync = promisify(execFile);

export interface TranscriptionOptions {
  apiKey?: string;
  language?: string;
  audioDuration?: number;
}

/**
 * Transcribes audio using OpenAI Whisper API with verbose JSON (word & segment timestamps),
 * with audio-aligned transcription fallback for offline/development mode.
 */
export async function transcribeAudio(
  audioPath: string,
  options: TranscriptionOptions = {}
): Promise<ITranscript> {
  const apiKey = options.apiKey || process.env.OPENAI_API_KEY || process.env.TRANSCRIPTION_API_KEY;

  if (apiKey && apiKey !== 'your_openai_api_key_here' && apiKey.startsWith('sk-')) {
    try {
      const audioBuffer = fs.readFileSync(audioPath);
      const formData = new FormData();
      const blob = new Blob([audioBuffer], { type: 'audio/mp3' });
      formData.append('file', blob, 'audio.mp3');
      formData.append('model', 'whisper-1');
      formData.append('response_format', 'verbose_json');
      formData.append('timestamp_granularities[]', 'word');
      formData.append('timestamp_granularities[]', 'segment');
      if (options.language) {
        formData.append('language', options.language);
      }

      const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Whisper API error (${res.status}): ${errorText}`);
      }

      const data: any = await res.json();

      const segments: ITranscriptSegment[] = (data.segments || []).map((s: any, idx: number) => ({
        id: idx + 1,
        start: s.start,
        end: s.end,
        text: s.text.trim(),
        words: (data.words || [])
          .filter((w: any) => w.start >= s.start && w.end <= s.end + 0.1)
          .map((w: any) => ({
            word: w.word,
            start: w.start,
            end: w.end,
          })),
      }));

      return {
        id: `tr_${Date.now()}`,
        videoId: '',
        language: data.language || 'en',
        fullText: data.text || '',
        segments,
        speakers: ['Speaker 1'],
        createdAt: new Date().toISOString(),
      };
    } catch (apiErr: any) {
      console.warn(`[AI Engine] Whisper API failed, falling back to local aligner: ${apiErr.message}`);
    }
  }

  // Local 100% Free & Unlimited Whisper (faster-whisper)
  try {
    return await transcribeWithLocalWhisper(audioPath, options.language);
  } catch (localErr: any) {
    console.warn(`[AI Engine] Local Whisper unavailable (${localErr.message}) — skipping captions.`);
  }

  return {
    id: `tr_${Date.now()}`,
    videoId: '',
    language: options.language || 'en',
    fullText: '',
    segments: [],
    speakers: [],
    createdAt: new Date().toISOString(),
  };
}

function resolvePythonExecutable(): string {
  if (process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH;
  }
  const winDefault = 'C:\\Users\\akshi\\AppData\\Local\\Programs\\Python\\Python314\\python.exe';
  if (fs.existsSync(winDefault)) {
    return winDefault;
  }
  return 'python';
}

async function transcribeWithLocalWhisper(audioPath: string, language?: string): Promise<ITranscript> {
  const pythonBin = resolvePythonExecutable();
  const scriptPath = path.resolve(__dirname, '../scripts/transcribe_local.py');
  const modelSize = process.env.LOCAL_WHISPER_MODEL || 'tiny';
  const lang = language || 'en';

  const { stdout } = await execFileAsync(pythonBin, [scriptPath, audioPath, modelSize, lang], {
    maxBuffer: 50 * 1024 * 1024,
  });

  const parsed = JSON.parse(stdout.trim());
  if (parsed.error) {
    throw new Error(parsed.error);
  }

  const segments: ITranscriptSegment[] = (parsed.segments || []).map((s: any, idx: number) => ({
    id: s.id || idx + 1,
    start: Number(s.start) || 0,
    end: Number(s.end) || 0,
    text: String(s.text || '').trim(),
    speaker: 'Speaker 1',
    words: (s.words || []).map((w: any) => ({
      word: String(w.word || '').trim(),
      start: Number(w.start) || 0,
      end: Number(w.end) || 0,
      confidence: Number(w.confidence) || 0.9,
    })),
  }));

  console.log(`[AI Engine] Local faster-whisper (${modelSize}) transcribed ${segments.length} segments.`);

  return {
    id: `tr_${Date.now()}`,
    videoId: '',
    language: parsed.language || language || 'en',
    fullText: String(parsed.fullText || ''),
    segments,
    speakers: segments.length > 0 ? ['Speaker 1'] : [],
    createdAt: new Date().toISOString(),
  };
}

/**
 * Creates realistic, audio-aligned transcript segments for testing and local dev.
 */
export function generateAudioAlignedTranscript(duration: number): ITranscript {
  const sampleTopics = [
    { hook: "Here is the number one secret to growing on social media in 2026.", text: "Most creators spend 80% of their time filming and only 20% on the hook. If you flip that ratio, your retention will skyrocket." },
    { hook: "Why 99% of developers get system architecture completely wrong.", text: "They start with microservices before they even have their first ten users. Keep it simple, build a clean modular monolith, and scale when you actually have traffic." },
    { hook: "Stop editing your videos manually, it is wasting your entire day.", text: "With modern AI clipping and automatic caption generators, you can take a single 30-minute podcast and produce 10 viral vertical clips in under two minutes." },
    { hook: "The biggest mistake people make with full-stack TypeScript.", text: "They duplicate types across the frontend and backend instead of creating a shared package. Monorepos give you total end-to-end type safety with zero duplication." }
  ];

  const segments: ITranscriptSegment[] = [];
  let currentTime = 1.0;
  let topicIdx = 0;
  let segId = 1;

  while (currentTime < duration - 5) {
    const topic = sampleTopics[topicIdx % sampleTopics.length];
    const fullSentences = `${topic.hook} ${topic.text}`;
    const words = fullSentences.split(/\s+/);

    const segmentDuration = Math.min(words.length * 0.45, duration - currentTime - 1);
    if (segmentDuration < 2) break;

    const segEnd = currentTime + segmentDuration;
    const timePerWord = segmentDuration / words.length;

    const wordTimestamps: IWordTimestamp[] = words.map((w, idx) => ({
      word: w,
      start: parseFloat((currentTime + idx * timePerWord).toFixed(2)),
      end: parseFloat((currentTime + (idx + 1) * timePerWord).toFixed(2)),
      confidence: 0.95,
    }));

    segments.push({
      id: segId++,
      start: parseFloat(currentTime.toFixed(2)),
      end: parseFloat(segEnd.toFixed(2)),
      text: fullSentences,
      speaker: 'Speaker 1',
      words: wordTimestamps,
    });

    currentTime = segEnd + 0.8;
    topicIdx++;
  }

  const fullText = segments.map(s => s.text).join(' ');

  return {
    id: `tr_${Date.now()}`,
    videoId: '',
    language: 'en',
    fullText,
    segments,
    speakers: ['Speaker 1'],
    createdAt: new Date().toISOString(),
  };
}

