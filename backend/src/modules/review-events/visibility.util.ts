import { AiRevealPolicy } from '@prisma/client';

export function buildStageFilteredPayload(params: {
  article: any;
  stage: {
    showAuthorIdentity: boolean;
    aiRevealPolicy: AiRevealPolicy;
    visibleFields: string[];
  };
  assignmentStatus: string;
  latestAiEvaluation: any | null;
}) {
  const { article, stage, assignmentStatus, latestAiEvaluation } = params;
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

  if (stage.aiRevealPolicy === AiRevealPolicy.ALWAYS_SHOW) {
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
