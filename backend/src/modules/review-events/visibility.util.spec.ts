import { AiPrecedence, AiRevealPolicy, StageTriggerCondition } from '@prisma/client';
import { buildStageFilteredPayload, evaluateConditionalStageRules } from './visibility.util';

describe('Review Event Field Visibility & AI Reveal Policy', () => {
  const sampleArticle = {
    id: 'art-1',
    trackingCode: 'MHEALTH-100',
    status: 'SUBMITTED',
    title: 'English Title',
    titleFa: 'عنوان فارسی',
    abstract: 'Abstract content',
    articleType: 'Systematic Review',
    category: { name: 'Digital Health' },
    keywords: [{ keyword: { term: 'mHealth' } }],
    authors: [{ firstName: 'Ali', lastName: 'Rezaei', email: 'ali@test.edu' }],
    submitter: { email: 'ali@test.edu' },
    files: [
      { id: 'f1', kind: 'MAIN_MANUSCRIPT', originalName: 'author_file.pdf' },
      { id: 'f2', kind: 'ANONYMOUS_MANUSCRIPT', originalName: 'anon.pdf' },
    ],
  };

  const sampleAi = { id: 'ai-1', rawScore: 72, ceilingScore: 75, percentage: 96 };

  it('hides author identity and locks AI until human check when SHOW_AFTER_HUMAN_CHECK is set', () => {
    const res = buildStageFilteredPayload({
      article: sampleArticle,
      stage: {
        showAuthorIdentity: false,
        aiRevealPolicy: AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK,
        visibleFields: ['titleFa', 'titleEn', 'abstract', 'files', 'authors'],
      },
      assignmentStatus: 'PENDING',
      latestAiEvaluation: sampleAi,
    });

    expect(res.filteredArticle.authors).toEqual([]);
    expect(res.filteredArticle.submitter).toBeNull();
    expect(res.filteredArticle.authorIdentityHidden).toBe(true);
    expect(res.filteredArticle.files).toHaveLength(1);
    expect(res.filteredArticle.files[0].kind).toBe('ANONYMOUS_MANUSCRIPT');
    expect(res.aiEvaluation).toBeNull();
    expect(res.aiAccessState).toBe('LOCKED_UNTIL_CHECK');
  });

  it('unlocks AI after human completion while keeping author hidden', () => {
    const res = buildStageFilteredPayload({
      article: sampleArticle,
      stage: {
        showAuthorIdentity: false,
        aiRevealPolicy: AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK,
        visibleFields: ['titleFa', 'abstract'],
      },
      assignmentStatus: 'COMPLETED',
      latestAiEvaluation: sampleAi,
    });

    expect(res.filteredArticle.title).toBeUndefined();
    expect(res.filteredArticle.titleFa).toBe('عنوان فارسی');
    expect(res.aiEvaluation).toEqual(sampleAi);
    expect(res.aiAccessState).toBe('VISIBLE');
  });

  it('never exposes AI when NEVER_SHOW is configured', () => {
    const res = buildStageFilteredPayload({
      article: sampleArticle,
      stage: {
        showAuthorIdentity: true,
        aiRevealPolicy: AiRevealPolicy.NEVER_SHOW,
        visibleFields: ['titleEn', 'authors'],
      },
      assignmentStatus: 'COMPLETED',
      latestAiEvaluation: sampleAi,
    });

    expect(res.filteredArticle.authors).toHaveLength(1);
    expect(res.aiEvaluation).toBeNull();
    expect(res.aiAccessState).toBe('HIDDEN_BY_POLICY');
  });

  it('hides AI when event is NO_AI even if stage policy is ALWAYS_SHOW', () => {
    const res = buildStageFilteredPayload({
      article: sampleArticle,
      stage: {
        showAuthorIdentity: false,
        aiRevealPolicy: AiRevealPolicy.ALWAYS_SHOW,
        visibleFields: ['titleEn'],
      },
      eventAiPrecedence: AiPrecedence.NO_AI,
      assignmentStatus: 'PENDING',
      latestAiEvaluation: sampleAi,
    });
    expect(res.aiEvaluation).toBeNull();
    expect(res.aiAccessState).toBe('HIDDEN_BY_POLICY');
  });

  it('triggers 3rd pass on score discrepancy >= threshold and ignores minor differences', () => {
    const triggered = evaluateConditionalStageRules({
      triggerCondition: StageTriggerCondition.ON_SCORE_DISCREPANCY,
      discrepancyThreshold: 15,
      priorStagesCompleted: true,
      completedScores: [85, 60],
      completedRecommendations: ['ACCEPT', 'MINOR_REVISION'],
    });
    expect(triggered.triggered).toBe(true);
    expect(triggered.discrepancy).toBe(25);

    const notTriggered = evaluateConditionalStageRules({
      triggerCondition: StageTriggerCondition.ON_SCORE_DISCREPANCY,
      discrepancyThreshold: 15,
      priorStagesCompleted: true,
      completedScores: [78, 70],
      completedRecommendations: ['ACCEPT', 'ACCEPT'],
    });
    expect(notTriggered.triggered).toBe(false);
    expect(notTriggered.discrepancy).toBe(8);
  });

  it('triggers on recommendation conflict and borderline average score', () => {
    const conflict = evaluateConditionalStageRules({
      triggerCondition: StageTriggerCondition.ON_RECOMMENDATION_CONFLICT,
      priorStagesCompleted: true,
      completedScores: [70, 68],
      completedRecommendations: ['ACCEPT', 'REJECT'],
    });
    expect(conflict.triggered).toBe(true);

    const borderline = evaluateConditionalStageRules({
      triggerCondition: StageTriggerCondition.ON_BORDERLINE_SCORE,
      borderlineMin: 45,
      borderlineMax: 65,
      priorStagesCompleted: true,
      completedScores: [50, 60],
      completedRecommendations: [],
    });
    expect(borderline.triggered).toBe(true);
    expect(borderline.averageScore).toBe(55);
  });
});
