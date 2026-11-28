import fs from 'fs';
import path from 'path';
import { ITranscriptSegment, ICaptionSettings, IWordTimestamp } from '@clipforge/shared-types';

export function formatAssTimestamp(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const centis = Math.floor((seconds % 1) * 100);

  return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function formatSrtTimestamp(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const millis = Math.floor((seconds % 1) * 1000);

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

/**
 * Generates an Advanced SubStation Alpha (.ass) subtitle file with full styling
 * and animated word-highlighting capabilities for TikTok/Reels style captions.
 */
export function generateAssSubtitles(
  segments: ITranscriptSegment[],
  clipStart: number,
  clipEnd: number,
  outputPath: string,
  settings: ICaptionSettings
): string {
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // Define styling based on template
  let fontName = 'Arial';
  let fontSize = settings.fontSize || 24;
  let primaryColor = '&H00FFFFFF'; // White (AABBGGRR)
  let outlineColor = '&H00000000'; // Black
  let outlineWidth = settings.outlineWidth ?? 2;
  let shadow = 1;
  let bold = 1;
  let alignment = 2; // Bottom Center

  if (settings.position === 'top') alignment = 8;
  if (settings.position === 'middle') alignment = 5;

  switch (settings.template) {
    case 'bold':
      fontName = 'Impact';
      fontSize = Math.round(fontSize * 1.25);
      primaryColor = '&H0000FFFF'; // Vibrant Yellow
      outlineWidth = 3;
      break;
    case 'karaoke':
      fontName = 'Arial Black';
      primaryColor = '&H0000F5FF'; // Gold / Yellow
      outlineWidth = 2.5;
      break;
    case 'minimal':
      fontName = 'Helvetica';
      bold = 0;
      outlineWidth = 1;
      shadow = 0;
      break;
    case 'social':
      fontName = 'Montserrat';
      fontSize = Math.round(fontSize * 1.15);
      primaryColor = '&H00FFFFFF';
      outlineColor = '&H0018181B';
      outlineWidth = 3;
      break;
    case 'modern':
    default:
      fontName = 'Arial';
      break;
  }

  const assHeader = `[Script Info]
Title: ClipForge Captions
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.601
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize * 2},${primaryColor},&H000000FF,${outlineColor},&H80000000,${bold},0,0,0,100,100,1,0,1,${outlineWidth * 2},${shadow * 2},${alignment},50,50,${settings.offsetY || 220},1
Style: HookBanner,Arial Black,54,&H0000F5FF,&H000000FF,&H00000000,&HB0101018,1,0,0,0,100,100,1,0,3,14,0,8,70,70,170,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const dialogueLines: string[] = [];

  // Attractive opening Hook Banner for the first 4.5 seconds
  const clipDuration = Math.max(0.5, clipEnd - clipStart);
  if (settings.showHookOverlay && settings.hookText && settings.hookText.trim()) {
    const cleanHook = settings.hookText.replace(/\r?\n/g, ' ').trim().toUpperCase();
    const hookEnd = Math.min(clipDuration, 4.5);
    dialogueLines.push(
      `Dialogue: 1,${formatAssTimestamp(0)},${formatAssTimestamp(hookEnd)},HookBanner,,0,0,0,,{\\fad(200,350)}${cleanHook}`
    );
  }

  if (settings.enabled) {
    for (const seg of segments) {
    // Only include words within the clip range
    if (seg.end <= clipStart || seg.start >= clipEnd) continue;

    const segStart = Math.max(0, seg.start - clipStart);
    const segEnd = Math.min(clipEnd - clipStart, seg.end - clipStart);

    if (seg.words && seg.words.length > 0 && settings.template === 'karaoke') {
      // Word-level karaoke timing
      const wordsInClip = seg.words.filter(w => w.end > clipStart && w.start < clipEnd);
      if (wordsInClip.length === 0) continue;

      // Group words into lines of maxWordsPerLine
      const maxWords = settings.maxWordsPerLine || 4;
      for (let i = 0; i < wordsInClip.length; i += maxWords) {
        const chunk = wordsInClip.slice(i, i + maxWords);
        const chunkStart = Math.max(0, chunk[0].start - clipStart);
        const chunkEnd = Math.min(clipEnd - clipStart, chunk[chunk.length - 1].end - clipStart);

        let kText = '';
        for (const w of chunk) {
          const wStart = Math.max(0, w.start - clipStart);
          const wEnd = Math.min(clipEnd - clipStart, w.end - clipStart);
          const centiDuration = Math.max(5, Math.round((wEnd - wStart) * 100));
          kText += `{\\k${centiDuration}}${w.word.trim()} `;
        }

        dialogueLines.push(
          `Dialogue: 0,${formatAssTimestamp(chunkStart)},${formatAssTimestamp(chunkEnd)},Default,,0,0,0,,${kText.trim()}`
        );
      }
    } else {
      // Segment level subtitle
      const cleanText = seg.text.replace(/\r?\n/g, ' ').trim();
      dialogueLines.push(
        `Dialogue: 0,${formatAssTimestamp(segStart)},${formatAssTimestamp(segEnd)},Default,,0,0,0,,${cleanText}`
      );
    }
  }
  }

  const assContent = assHeader + dialogueLines.join('\n') + '\n';
  fs.writeFileSync(outputPath, assContent, 'utf-8');
  return outputPath;
}

export function generateSrtSubtitles(
  segments: ITranscriptSegment[],
  clipStart: number,
  clipEnd: number,
  outputPath: string
): string {
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  let srtContent = '';
  let counter = 1;

  for (const seg of segments) {
    if (seg.end <= clipStart || seg.start >= clipEnd) continue;

    const segStart = Math.max(0, seg.start - clipStart);
    const segEnd = Math.min(clipEnd - clipStart, seg.end - clipStart);

    srtContent += `${counter}\n`;
    srtContent += `${formatSrtTimestamp(segStart)} --> ${formatSrtTimestamp(segEnd)}\n`;
    srtContent += `${seg.text.trim()}\n\n`;
    counter++;
  }

  fs.writeFileSync(outputPath, srtContent, 'utf-8');
  return outputPath;
}

