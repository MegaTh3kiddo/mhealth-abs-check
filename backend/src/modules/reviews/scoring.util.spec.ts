import { calculateReviewScores, computeAggregateStats } from './scoring.util';

describe('MHealth Scoring & Statistics Engine', () => {
  const systematicQuestions = [
    { id: 'q1', label: 'Title', type: 'NUMERIC_SCORE', weight: 1, maxScore: 3, isRequired: true },
    { id: 'q2', label: 'Intro', type: 'NUMERIC_SCORE', weight: 1, maxScore: 7, isRequired: true },
    { id: 'q3', label: 'Methods', type: 'NUMERIC_SCORE', weight: 1, maxScore: 30, isRequired: true },
    { id: 'q4', label: 'Results', type: 'NUMERIC_SCORE', weight: 1, maxScore: 10, isRequired: true },
    { id: 'q5', label: 'Discussion', type: 'NUMERIC_SCORE', weight: 1, maxScore: 20, isRequired: true },
    { id: 'q6', label: 'Keywords', type: 'NUMERIC_SCORE', weight: 1, maxScore: 5, isRequired: true },
    { id: 'q7', label: 'Optional Criterion', type: 'NUMERIC_SCORE', weight: 1, maxScore: 5, isOptional: true, isRequired: false },
  ];

  it('computes raw, percentage, and normalized score out of 100 for Systematic Review (75)', () => {
    const res = calculateReviewScores(
      systematicQuestions,
      [
        { questionId: 'q1', numericValue: 3 },
        { questionId: 'q2', numericValue: 6 },
        { questionId: 'q3', numericValue: 24 },
        { questionId: 'q4', numericValue: 9 },
        { questionId: 'q5', numericValue: 18 },
        { questionId: 'q6', numericValue: 5 },
        { questionId: 'q7', isNotApplicable: true },
      ],
      75,
      2,
    );
    expect(res.rawScore).toBe(65);
    expect(res.maxPossibleScore).toBe(75);
    expect(res.normalizedScore).toBe(86.67);
  });

  it('rejects incomplete required criteria and out-of-range scores', () => {
    expect(() =>
      calculateReviewScores(systematicQuestions, [{ questionId: 'q1', numericValue: 5 }], 75),
    ).toThrow();
    expect(() =>
      calculateReviewScores(systematicQuestions, [{ questionId: 'q1', isNotApplicable: true }], 75),
    ).toThrow();
  });

  it('computes average, median, variance, stdDev, min, max, and disagreement', () => {
    const stats = computeAggregateStats([70, 80, 90], 2);
    expect(stats.average).toBe(80);
    expect(stats.median).toBe(80);
    expect(stats.min).toBe(70);
    expect(stats.max).toBe(90);
    expect(stats.disagreement).toBe(20);
    expect(stats.stdDev).toBe(8.16);
  });
});
