import { AiPrecedence, AiRevealPolicy, StageTriggerCondition } from '@prisma/client';

export function buildStageFilteredPayload(params: {
  article: any;
  stage: {
    showAuthorIdentity: boolean;
    aiRevealPolicy: AiRevealPolicy;
    visibleFields: string[];
    allowAiInStage?: boolean;
  };
  eventAiPrecedence?: AiPrecedence;
  assignmentStatus: string;
  latestAiEvaluation: any | null;
}) {
  const { article, stage, eventAiPrecedence, assignmentStatus, latestAiEvaluation } = params;
  const visible = new Set(stage.visibleFields || []);

  const filteredArticle: Record<string, any> = {
    id: article.id,
    trackingCode: article.trackingCode,
    status: article.status,
  };

  if (visible.has('titleEn')) filteredArticle.title = article.title;
  if (visible.has('titleFa')) filteredArticle.titleFa = article.titleFa;
  if (visible.has('abstract')) filteredArticle.abstract = article.abstract;
  if (visible.has('studyType')) filteredArticle.articleType = article.articleType;
  if (visible.has('category')) filteredArticle.category = article.category || null;
  if (visible.has('keywords')) {
    filteredArticle.keywords = (article.keywords || []).map((k: any) => k.keyword?.term || k);
  }
  if (visible.has('files')) {
    filteredArticle.files = (article.files || []).filter((f: any) =>
      stage.showAuthorIdentity ? true : f.kind !== 'MAIN_MANUSCRIPT' && f.kind !== 'COVER_LETTER',
    );
  }

  if (stage.showAuthorIdentity && visible.has('authors')) {
    filteredArticle.authors = article.authors || [];
    filteredArticle.submitter = article.submitter || null;
  } else {
    filteredArticle.authors = [];
    filteredArticle.submitter = null;
    filteredArticle.authorIdentityHidden = true;
  }

  let aiEvaluation: any = null;
  let aiAccessState: 'VISIBLE' | 'LOCKED_UNTIL_CHECK' | 'HIDDEN_BY_POLICY' = 'HIDDEN_BY_POLICY';

  const aiEnabled = eventAiPrecedence !== AiPrecedence.NO_AI && stage.allowAiInStage !== false;

  if (!aiEnabled) {
    aiEvaluation = null;
    aiAccessState = 'HIDDEN_BY_POLICY';
  } else if (stage.aiRevealPolicy === AiRevealPolicy.ALWAYS_SHOW) {
    aiEvaluation = latestAiEvaluation;
    aiAccessState = 'VISIBLE';
  } else if (stage.aiRevealPolicy === AiRevealPolicy.SHOW_AFTER_HUMAN_CHECK) {
    if (assignmentStatus === 'COMPLETED') {
      aiEvaluation = latestAiEvaluation;
      aiAccessState = 'VISIBLE';
    } else {
      aiEvaluation = null;
      aiAccessState = 'LOCKED_UNTIL_CHECK';
    }
  } else {
    aiEvaluation = null;
    aiAccessState = 'HIDDEN_BY_POLICY';
  }

  return { filteredArticle, aiEvaluation, aiAccessState };
}

export interface StageRuleCheckInput {
  triggerCondition: StageTriggerCondition;
  discrepancyThreshold?: number | null;
  borderlineMin?: number | null;
  borderlineMax?: number | null;
  priorStagesCompleted: boolean;
  completedScores: number[];
  completedRecommendations: string[];
}

export interface StageRuleCheckResult {
  triggered: boolean;
  reason: string | null;
  discrepancy: number | null;
  averageScore: number | null;
}

export function evaluateConditionalStageRules(input: StageRuleCheckInput): StageRuleCheckResult {
  const scores = input.completedScores.filter((s) => typeof s === 'number' && !Number.isNaN(s));
  const avg = scores.length > 0 ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : null;
  const discrepancy =
    scores.length >= 2 ? Number((Math.max(...scores) - Math.min(...scores)).toFixed(2)) : null;

  switch (input.triggerCondition) {
    case StageTriggerCondition.ALWAYS:
      return { triggered: true, reason: 'همیشه فعال', discrepancy, averageScore: avg };

    case StageTriggerCondition.AFTER_PREVIOUS_COMPLETE:
      return {
        triggered: input.priorStagesCompleted,
        reason: input.priorStagesCompleted ? 'مرحله قبلی تکمیل شد' : null,
        discrepancy,
        averageScore: avg,
      };

    case StageTriggerCondition.ON_SCORE_DISCREPANCY: {
      const threshold = input.discrepancyThreshold ?? 15;
      if (discrepancy !== null && discrepancy >= threshold) {
        return {
          triggered: true,
          reason: `اختلاف نمره ${discrepancy} امتیازی (آستانه: ${threshold})`,
          discrepancy,
          averageScore: avg,
        };
      }
      return { triggered: false, reason: null, discrepancy, averageScore: avg };
    }

    case StageTriggerCondition.ON_RECOMMENDATION_CONFLICT: {
      const unique = Array.from(new Set(input.completedRecommendations.filter(Boolean)));
      if (unique.length >= 2) {
        return {
          triggered: true,
          reason: `تضاد در پیشنهاد نهایی داوران (${unique.join(' در برابر ')})`,
          discrepancy,
          averageScore: avg,
        };
      }
      return { triggered: false, reason: null, discrepancy, averageScore: avg };
    }

    case StageTriggerCondition.ON_BORDERLINE_SCORE: {
      const min = input.borderlineMin ?? 45;
      const max = input.borderlineMax ?? 65;
      if (avg !== null && avg >= min && avg <= max) {
        return {
          triggered: true,
          reason: `نمره میانگین (${avg}) در بازه مرزی ${min} تا ${max}`,
          discrepancy,
          averageScore: avg,
        };
      }
      return { triggered: false, reason: null, discrepancy, averageScore: avg };
    }

    case StageTriggerCondition.MANUAL_BY_EDITOR:
    default:
      return { triggered: false, reason: null, discrepancy, averageScore: avg };
  }
}
