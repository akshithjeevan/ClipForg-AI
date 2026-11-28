import { describe, it, expect } from 'vitest';
import { detectHighlightsHeuristically, calculateViralityScore } from '@clipforge/ai-engine';
import { ITranscriptSegment } from '@clipforge/shared-types';

describe('AI Engine - Highlight Detection & Scoring', () => {
  const sampleSegments: ITranscriptSegment[] = [
    { id: 1, start: 0, end: 15, text: 'Here is the number one secret to growing your brand on YouTube.' },
    { id: 2, start: 15, end: 35, text: 'Most people spend hours on editing when they should focus on the opening hook.' },
    { id: 3, start: 35, end: 60, text: 'If your first 3 seconds do not grab attention, the rest of the video does not matter.' },
    { id: 4, start: 60, end: 90, text: 'Follow this framework and watch your engagement double overnight.' },
  ];

  it('should detect candidate highlights within duration boundaries', () => {
    const candidates = detectHighlightsHeuristically(sampleSegments, 20, 60, 3, 90);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates[0].score).toBeGreaterThanOrEqual(70);
    expect(candidates[0].startTime).toBeGreaterThanOrEqual(0);
    expect(candidates[0].endTime).toBeLessThanOrEqual(90);
    expect(candidates[0].duration).toBeGreaterThanOrEqual(20);
    expect(candidates[0].duration).toBeLessThanOrEqual(60);
  });

  it('should calculate virality score with appropriate weightings', () => {
    const highVirality = calculateViralityScore(10, 150, 40, true);
    const lowVirality = calculateViralityScore(2, 80, 100, false);

    expect(highVirality).toBeGreaterThan(85);
    expect(lowVirality).toBeLessThan(75);
  });
});

