export function calculateViralityScore(
  hookWordCount: number,
  speechRateWordsPerMin: number,
  durationSeconds: number,
  hasQuestionOrNumbers: boolean
): number {
  let score = 70;

  // Duration sweet spot for shorts: 30-50 seconds
  if (durationSeconds >= 25 && durationSeconds <= 55) {
    score += 12;
  } else if (durationSeconds < 20 || durationSeconds > 75) {
    score -= 8;
  }

  // Hook conciseness: 5-15 words
  if (hookWordCount >= 5 && hookWordCount <= 18) {
    score += 8;
  }

  // Natural energetic speaking rate: 130-170 wpm
  if (speechRateWordsPerMin >= 130 && speechRateWordsPerMin <= 175) {
    score += 6;
  }

  if (hasQuestionOrNumbers) {
    score += 4;
  }

  return Math.min(99, Math.max(50, Math.round(score)));
}

