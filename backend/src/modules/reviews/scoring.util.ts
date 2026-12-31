import { BadRequestException } from '@nestjs/common';

export interface ScoringQuestion {
  id: string;
  label: string;
  type: string;
  weight: number;
  maxScore?: number | null;
  isOptional?: boolean;
  isRequired?: boolean;
}

export interface ScoringAnswer {
  questionId: string;
  numericValue?: number | null;
  textValue?: string | null;
  isNotApplicable?: boolean;
}

export interface ReviewScoreSummary {
  rawScore: number;
  maxPossibleScore: number;
  percentageScore: number;
  normalizedScore: number;
  weightedScore: number;
}

export function roundTo(value: number, digits = 2): number {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

export function calculateReviewScores(
  questions: ScoringQuestion[],
  answers: ScoringAnswer[],
  scaleMax: number,
  roundingDigits = 2,
): ReviewScoreSummary {
  const ansMap = new Map(answers.map((a) => [a.questionId, a]));
  let rawScore = 0;
  let maxPossibleScore = 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const q of questions) {
    const ans = ansMap.get(q.id);
    const isNa = Boolean(ans?.isNotApplicable);

    if (isNa && !q.isOptional) {
      throw new BadRequestException(`Required criterion "${q.label}" cannot be marked Not Applicable`);
    }
    if (isNa && q.isOptional) {
      continue;
    }

    const isNumeric = q.type === 'NUMERIC_SCORE' || q.type === 'RATING';
    if (q.isRequired && (!ans || (isNumeric && typeof ans.numericValue !== 'number') || (!isNumeric && !ans.textValue?.trim()))) {
      throw new BadRequestException(`Missing required answer for criterion "${q.label}"`);
    }

    if (isNumeric && typeof ans?.numericValue === 'number') {
      const criterionMax = q.maxScore ?? scaleMax;
      if (!Number.isFinite(ans.numericValue) || ans.numericValue < 0 || ans.numericValue > criterionMax) {
        throw new BadRequestException(
          `Score ${ans.numericValue} for "${q.label}" must be between 0 and ${criterionMax}`,
        );
      }
      rawScore += ans.numericValue;
      maxPossibleScore += criterionMax;
      weightedSum += ans.numericValue * (q.weight || 1);
      totalWeight += q.weight || 1;
    }
  }

  const percentageScore = maxPossibleScore > 0 ? (rawScore / maxPossibleScore) * 100 : 0;
  const normalizedScore = roundTo(percentageScore, roundingDigits);

  return {
    rawScore: roundTo(rawScore, roundingDigits),
    maxPossibleScore: roundTo(maxPossibleScore, roundingDigits),
    percentageScore: roundTo(percentageScore, roundingDigits),
    normalizedScore,
    weightedScore: totalWeight > 0 ? roundTo(weightedSum / totalWeight, roundingDigits) : normalizedScore,
  };
}

export interface AggregateStats {
  count: number;
  average: number;
  median: number;
  variance: number;
  stdDev: number;
  min: number;
  max: number;
  disagreement: number;
}

export function computeAggregateStats(scores: number[], roundingDigits = 2): AggregateStats {
  if (!scores.length) {
    return { count: 0, average: 0, median: 0, variance: 0, stdDev: 0, min: 0, max: 0, disagreement: 0 };
  }
  const sorted = [...scores].sort((a, b) => a - b);
  const count = sorted.length;
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const average = sum / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance = sorted.reduce((acc, v) => acc + Math.pow(v - average, 2), 0) / count;
  const stdDev = Math.sqrt(variance);
  const min = sorted[0];
  const max = sorted[count - 1];

  return {
    count,
    average: roundTo(average, roundingDigits),
    median: roundTo(median, roundingDigits),
    variance: roundTo(variance, roundingDigits),
    stdDev: roundTo(stdDev, roundingDigits),
    min: roundTo(min, roundingDigits),
    max: roundTo(max, roundingDigits),
    disagreement: roundTo(max - min, roundingDigits),
  };
}
