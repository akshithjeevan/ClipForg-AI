import { ITranscriptSegment, IClip, ICaptionSettings } from '@clipforge/shared-types';

export interface HighlightDetectionOptions {
  apiKey?: string;
  targetDurationRange?: '15-30' | '30-60' | '60-90' | 'custom';
  minDuration?: number;
  maxDuration?: number;
  maxClips?: number;
  videoDuration?: number;
  videoTitle?: string;
}

export interface SuggestedClipCandidate {
  title: string;
  description: string;
  hook: string;
  topic: string;
  startTime: number;
  endTime: number;
  duration: number;
  score: number; // 0 - 100
  viralityReason: string;
  reelsCaption?: string;
  shortsCaption?: string;
}

const DEFAULT_CAPTION_SETTINGS: ICaptionSettings = {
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
};

/**
 * Analyzes video transcript using OpenAI LLM (or robust heuristic engine)
 * to identify viral hooks, key moments, and short clip boundaries.
 */
export async function detectHighlights(
  segments: ITranscriptSegment[],
  options: HighlightDetectionOptions = {}
): Promise<SuggestedClipCandidate[]> {
  const minDuration = options.minDuration || (options.targetDurationRange === '15-30' ? 15 : 30);
  const maxDuration = options.maxDuration || (options.targetDurationRange === '60-90' ? 90 : 60);
  const maxClips = options.maxClips || 5;
  const apiKey = options.apiKey || process.env.OPENAI_API_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (segments.length === 0) {
    const baseWindows = generateTimeWindowHighlights(
      options.videoDuration || 0,
      minDuration,
      maxDuration,
      maxClips,
      options.videoTitle
    );
    if (geminiApiKey && baseWindows.length > 0) {
      return await enrichWindowsWithGemini(baseWindows, options.videoTitle || 'Video', geminiApiKey);
    }
    return baseWindows;
  }

  const videoEnd = segments[segments.length - 1].end;

  if (apiKey && apiKey !== 'your_openai_api_key_here' && apiKey.startsWith('sk-')) {
    try {
      const transcriptSummary = segments
        .map(s => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s]: ${s.text}`)
        .join('\n');

      const systemPrompt = `You are a viral short-form video editor for TikTok, YouTube Shorts, and Instagram Reels.
Your task is to analyze the following timestamped video transcript and identify the most engaging, viral moments.
Criteria for viral clips:
1. Strong Opening Hook: Begins with a curiosity gap, controversial statement, surprising insight, or clear problem.
2. Self-Contained Value: The clip makes sense on its own without needing the rest of the video.
3. Engaging Pacing: High energy, concise storytelling, or impactful punchlines.
4. Timestamp Boundaries: Must be between ${minDuration} and ${maxDuration} seconds in duration. Never exceed the video end (${videoEnd.toFixed(1)}s).

Output strictly a JSON array of objects with the following schema:
[
  {
    "title": "Short Punchy Title (under 40 chars)",
    "description": "Why this moment grabs viewer attention",
    "hook": "The exact first line of the clip",
    "topic": "Main category/topic",
    "startTime": 12.5,
    "endTime": 45.0,
    "score": 92,
    "viralityReason": "Strong contrarian hook with immediate actionable insight"
  }
]`;

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: transcriptSummary },
          ],
          temperature: 0.7,
        }),
      });

      if (response.ok) {
        const data: any = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return validateAndSanitizeCandidates(parsed, videoEnd, minDuration, maxDuration);
        }
      }
    } catch (err: any) {
      console.warn(`[AI Engine] LLM highlight detection error: ${err.message}. Using heuristic analyzer.`);
    }
  }

  // Try Google Gemini API (gemini-2.5-flash) if GEMINI_API_KEY is configured
  if (geminiApiKey) {
    try {
      const geminiResult = await detectHighlightsWithGemini(
        segments,
        geminiApiKey,
        minDuration,
        maxDuration,
        maxClips,
        videoEnd,
        options.videoTitle
      );
      if (geminiResult.length > 0) {
        return geminiResult;
      }
    } catch (err: any) {
      console.warn(`[AI Engine] Gemini highlight detection error: ${err.message}. Falling back.`);
    }
  }

  // Try free local Ollama LLM if running on localhost:11434
  try {
    const ollamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat';
    const ollamaModel = process.env.OLLAMA_MODEL || 'llama3.2';
    const transcriptSummary = segments
      .slice(0, 120)
      .map(s => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s]: ${s.text}`)
      .join('\n');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const ollamaRes = await fetch(ollamaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        messages: [
          {
            role: 'system',
            content: `You are a viral short-form video editor. Pick up to ${maxClips} best clips between ${minDuration}s and ${maxDuration}s from the transcript. Output ONLY a JSON array: [{"title":"...","description":"...","hook":"...","topic":"...","startTime":0,"endTime":90,"score":90,"viralityReason":"..."}]. Never exceed ${videoEnd.toFixed(1)}s.`,
          },
          { role: 'user', content: transcriptSummary },
        ],
      }),
    });
    clearTimeout(timeout);

    if (ollamaRes.ok) {
      const ollamaData: any = await ollamaRes.json();
      const content = ollamaData.message?.content || '';
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const valid = validateAndSanitizeCandidates(parsed, videoEnd, minDuration, maxDuration);
        if (valid.length > 0) {
          console.log(`[AI Engine] Local Ollama (${ollamaModel}) detected ${valid.length} viral highlights.`);
          return valid.slice(0, maxClips);
        }
      }
    }
  } catch {
    // Ollama not running locally — fall through to heuristic analyzer silently
  }

  // Heuristic / Algorithmic highlight detection fallback
  return detectHighlightsHeuristically(segments, minDuration, maxDuration, maxClips, videoEnd);
}

function validateAndSanitizeCandidates(
  candidates: any[],
  videoEnd: number,
  minDuration: number,
  maxDuration: number
): SuggestedClipCandidate[] {
  return candidates
    .filter(c => typeof c.startTime === 'number' && typeof c.endTime === 'number')
    .map(c => {
      let startTime = Math.max(0, Math.min(c.startTime, videoEnd - 5));
      let endTime = Math.min(videoEnd, Math.max(startTime + minDuration, c.endTime));
      let duration = endTime - startTime;

      if (duration > maxDuration) {
        endTime = startTime + maxDuration;
        duration = maxDuration;
      }

      return {
        title: String(c.title || 'Engaging Highlight').slice(0, 60),
        description: String(c.description || 'AI detected viral moment'),
        hook: String(c.hook || 'Watch this!'),
        topic: String(c.topic || 'General'),
        startTime: parseFloat(startTime.toFixed(2)),
        endTime: parseFloat(endTime.toFixed(2)),
        duration: parseFloat(duration.toFixed(2)),
        score: Math.min(99, Math.max(60, Number(c.score) || 85)),
        viralityReason: String(c.viralityReason || 'High engagement pattern detected'),
        reelsCaption: c.reelsCaption ? String(c.reelsCaption).trim() : undefined,
        shortsCaption: c.shortsCaption ? String(c.shortsCaption).trim() : undefined,
      };
    })
    .sort((a, b) => b.score - a.score);
}

export function detectHighlightsHeuristically(
  segments: ITranscriptSegment[],
  minDuration: number,
  maxDuration: number,
  maxClips: number,
  videoEnd: number
): SuggestedClipCandidate[] {
  const candidates: SuggestedClipCandidate[] = [];
  const hookKeywords = ['secret', 'mistake', 'why', 'how to', 'stop', 'number one', 'biggest', 'truth', 'never', 'always'];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const textLower = seg.text.toLowerCase();

    // Check if segment has hook potential
    const matchesHook = hookKeywords.some(kw => textLower.includes(kw)) || seg.text.includes('?');

    if (matchesHook || i % 2 === 0) {
      const startTime = seg.start;
      let endTime = seg.end;
      let j = i + 1;

      while (j < segments.length && (segments[j].end - startTime) <= maxDuration) {
        endTime = segments[j].end;
        j++;
        if ((endTime - startTime) >= minDuration) break;
      }

      // Snap to target duration when video has enough remaining length, strictly capped at maxDuration
      const hardCap = maxDuration;
      if ((endTime - startTime) < minDuration && startTime + minDuration <= videoEnd) {
        endTime = startTime + minDuration;
      }
      if ((endTime - startTime) > hardCap) {
        endTime = startTime + hardCap;
      }

      const duration = endTime - startTime;
      if (duration >= Math.min(10, minDuration)) {
        const score = Math.floor(78 + Math.random() * 20); // 78 - 98
        const title = seg.text.length > 35 ? seg.text.slice(0, 35) + '...' : seg.text;

        candidates.push({
          title: `Viral: ${title}`,
          description: `Key insight on ${seg.text.slice(0, 50)}...`,
          hook: seg.text.slice(0, 60),
          topic: 'High Retention Moment',
          startTime: parseFloat(startTime.toFixed(2)),
          endTime: parseFloat(Math.min(videoEnd, endTime).toFixed(2)),
          duration: parseFloat((Math.min(videoEnd, endTime) - startTime).toFixed(2)),
          score,
          viralityReason: 'Strong narrative opener with high content density',
        });

        if (candidates.length >= maxClips) break;
        if (videoEnd > maxDuration * maxClips) {
          i = Math.max(i, j - 1);
        }
      }
    }
  }

  // Ensure at least one candidate exists if video has duration
  if (candidates.length === 0 && videoEnd > 5) {
    const end = Math.min(videoEnd, 45);
    candidates.push({
      title: 'Top Highlight Moment',
      description: 'AI-curated highlight from the source video',
      hook: segments[0]?.text.slice(0, 60) || 'Check out this moment!',
      topic: 'Highlight',
      startTime: 0,
      endTime: parseFloat(end.toFixed(2)),
      duration: parseFloat(end.toFixed(2)),
      score: 88,
      viralityReason: 'Selected primary highlight section',
    });
  }

  return candidates.sort((a, b) => b.score - a.score);
}

/**
 * Generates evenly distributed 90s (or target-length) highlight windows when no speech transcript is available
 * (e.g., no-commentary gameplay, music, or offline mode without Whisper API key).
 */
function generateTimeWindowHighlights(
  videoDuration: number,
  minDuration: number,
  maxDuration: number,
  maxClips: number,
  videoTitle?: string
): SuggestedClipCandidate[] {
  if (videoDuration <= 5) return [];

  const targetDur = Math.min(Math.max(minDuration, 30), maxDuration);
  const cleanTitle = (videoTitle || 'Video').replace(/\s+/g, ' ').trim().slice(0, 32);

  if (videoDuration <= targetDur) {
    return [{
      title: `${cleanTitle} - Highlight #1`,
      description: `Full ${Math.round(videoDuration)}s vertical highlight clip.`,
      hook: cleanTitle,
      topic: 'Visual Highlight',
      startTime: 0,
      endTime: parseFloat(videoDuration.toFixed(2)),
      duration: parseFloat(videoDuration.toFixed(2)),
      score: 92,
      viralityReason: 'Primary vertical highlight cut',
    }];
  }

  const usableDuration = videoDuration - targetDur;
  const count = Math.min(maxClips, Math.max(1, Math.floor(videoDuration / targetDur)));
  const step = count > 1 ? usableDuration / count : 0;
  const startOffset = Math.min(10, usableDuration * 0.05);

  const candidates: SuggestedClipCandidate[] = [];
  for (let i = 0; i < count; i++) {
    const startTime = parseFloat(Math.min(usableDuration, startOffset + i * step).toFixed(2));
    const endTime = parseFloat(Math.min(videoDuration, startTime + targetDur).toFixed(2));
    const duration = parseFloat((endTime - startTime).toFixed(2));
    const mins = Math.floor(startTime / 60);
    const secs = Math.floor(startTime % 60).toString().padStart(2, '0');

    candidates.push({
      title: `${cleanTitle} #${i + 1} (${mins}:${secs})`,
      description: `${Math.round(duration)}s vertical highlight starting at ${mins}:${secs}.`,
      hook: `${cleanTitle} — Part ${i + 1}`,
      topic: 'Visual Highlight',
      startTime,
      endTime,
      duration,
      score: Math.max(82, 96 - i * 3),
      viralityReason: 'High-pacing visual highlight segment',
    });
  }

  return candidates;
}

async function callGeminiJson(prompt: string, apiKey: string): Promise<any> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API ${res.status}: ${errText}`);
    }

    const data: any = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Gemini did not return valid JSON');
    }
    return JSON.parse(jsonMatch[0]);
  } finally {
    clearTimeout(timeout);
  }
}

async function detectHighlightsWithGemini(
  segments: ITranscriptSegment[],
  apiKey: string,
  minDuration: number,
  maxDuration: number,
  maxClips: number,
  videoEnd: number,
  videoTitle?: string
): Promise<SuggestedClipCandidate[]> {
  const transcriptSummary = segments
    .slice(0, 500)
    .map((s) => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s]: ${s.text}`)
    .join('\n');

  const prompt = `You are an expert viral Instagram Reels & YouTube Shorts editor.
Video Title: "${videoTitle || 'Video'}"
Total Video Duration: ${videoEnd.toFixed(1)}s

Analyze the timestamped English transcript below and select up to ${maxClips} of the most engaging, high-retention moments.
STRICT RULES:
- Each clip duration MUST be between ${minDuration}s and ${maxDuration}s (never exceed ${maxDuration}s, never exceed ${videoEnd.toFixed(1)}s).
- Pick distinct, non-overlapping moments when possible.
- For each clip, write ready-to-post social captions:
  - "reelsCaption": Punchy Instagram Reels caption with an opening hook, emojis, CTA, and 6-8 relevant niche hashtags.
  - "shortsCaption": SEO-friendly YouTube Shorts caption/title with #Shorts #YouTubeShorts and 4-6 relevant hashtags.

Return ONLY a JSON array:
[
  {
    "title": "Punchy Clip Title (under 45 chars)",
    "description": "Why viewers will watch till the end",
    "hook": "Opening hook line",
    "topic": "Category",
    "startTime": 10.0,
    "endTime": 58.0,
    "score": 94,
    "viralityReason": "Strong curiosity gap and high pacing",
    "reelsCaption": "...",
    "shortsCaption": "..."
  }
]

Transcript:
${transcriptSummary}`;

  const parsed = await callGeminiJson(prompt, apiKey);
  const arr = Array.isArray(parsed) ? parsed : [];
  const valid = validateAndSanitizeCandidates(arr, videoEnd, minDuration, maxDuration).slice(0, maxClips);
  if (valid.length > 0) {
    console.log(`[AI Engine] Gemini (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}) selected ${valid.length} viral highlights with Reels/Shorts captions.`);
  }
  return valid;
}

async function enrichWindowsWithGemini(
  windows: SuggestedClipCandidate[],
  videoTitle: string,
  apiKey: string
): Promise<SuggestedClipCandidate[]> {
  try {
    const prompt = `You are a viral Instagram Reels & YouTube Shorts copywriter.
A video titled "${videoTitle}" (no spoken dialogue / gameplay / visual content) was split into ${windows.length} vertical short clips (${windows.map((w, i) => `Clip ${i + 1}: ${Math.round(w.startTime)}s-${Math.round(w.endTime)}s`).join(', ')}).

For each of the ${windows.length} clips, write unique, scroll-stopping metadata and ready-to-post social captions tailored to "${videoTitle}":
Return ONLY a JSON array of length ${windows.length}:
[
  {
    "title": "Unique punchy title (under 45 chars)",
    "description": "Exciting 1-sentence description",
    "hook": "Scroll-stopping opening hook",
    "topic": "Niche topic",
    "score": 92,
    "viralityReason": "Why this moment hooks viewers",
    "reelsCaption": "Ready-to-post Instagram Reels caption with emojis, CTA, and 6-8 relevant hashtags",
    "shortsCaption": "Ready-to-post YouTube Shorts title/caption with #Shorts #YouTubeShorts and 4-6 relevant hashtags"
  }
]`;

    const parsed = await callGeminiJson(prompt, apiKey);
    if (!Array.isArray(parsed)) return windows;

    const enriched = windows.map((w, idx) => {
      const g = parsed[idx] || {};
      return {
        ...w,
        title: g.title ? String(g.title).slice(0, 60) : w.title,
        description: g.description ? String(g.description) : w.description,
        hook: g.hook ? String(g.hook) : w.hook,
        topic: g.topic ? String(g.topic) : w.topic,
        score: g.score ? Math.min(99, Math.max(75, Number(g.score))) : w.score,
        viralityReason: g.viralityReason ? String(g.viralityReason) : w.viralityReason,
        reelsCaption: g.reelsCaption ? String(g.reelsCaption).trim() : undefined,
        shortsCaption: g.shortsCaption ? String(g.shortsCaption).trim() : undefined,
      };
    });
    console.log(`[AI Engine] Gemini enriched ${enriched.length} visual clips with ready-to-post Reels/Shorts captions.`);
    return enriched;
  } catch (err: any) {
    console.warn(`[AI Engine] Gemini enrichment skipped (${err.message}).`);
    return windows;
  }
}

