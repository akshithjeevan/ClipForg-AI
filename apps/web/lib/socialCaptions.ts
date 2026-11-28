import { IClip } from '@clipforge/shared-types';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'your', 'about',
  'part', 'viral', 'clip', 'video', 'highlight', 'short', 'shorts', 'reels',
  'only', 'most', 'what', 'when', 'where', 'which', 'their', 'there', 'have',
]);

function extractTopicTags(clip: IClip): string[] {
  const source = `${clip.title || ''} ${clip.topic || ''}`;
  const words = source
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w.toLowerCase()));

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    const key = w.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(`#${w}`);
    }
    if (unique.length >= 5) break;
  }
  return unique;
}

export function generateReelsCaption(clip: IClip): string {
  if (clip.reelsCaption && clip.reelsCaption.trim()) {
    return clip.reelsCaption.trim();
  }
  const hook = (clip.hook || clip.title || 'Watch till the end!').trim();
  const body = (clip.description || '').trim();
  const topicTags = extractTopicTags(clip);
  const tags = [...new Set([...topicTags, '#Reels', '#InstagramReels', '#ViralReels', '#ExplorePage', '#Trending'])].join(' ');

  const lines = [hook];
  if (body && body.toLowerCase() !== hook.toLowerCase()) {
    lines.push('', body);
  }
  lines.push('', 'Save & follow for more! 👇', '', tags);
  return lines.join('\n');
}

export function generateShortsCaption(clip: IClip): string {
  if (clip.shortsCaption && clip.shortsCaption.trim()) {
    return clip.shortsCaption.trim();
  }
  const title = (clip.title || clip.hook || 'Must Watch Moment!').trim();
  const body = (clip.description || '').trim();
  const topicTags = extractTopicTags(clip);
  const tags = [...new Set(['#Shorts', '#YouTubeShorts', ...topicTags, '#Viral', '#Trending'])].join(' ');

  const lines = [title];
  if (body && body.toLowerCase() !== title.toLowerCase()) {
    lines.push('', body);
  }
  lines.push('', tags);
  return lines.join('\n');
}

