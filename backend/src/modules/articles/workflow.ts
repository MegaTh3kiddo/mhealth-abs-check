import { ArticleStatus } from '@prisma/client';

export const ALLOWED_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  DRAFT: [ArticleStatus.SUBMITTED, ArticleStatus.WITHDRAWN],
  SUBMITTED: [ArticleStatus.TECHNICAL_CHECK, ArticleStatus.WITHDRAWN, ArticleStatus.REJECTED],
  TECHNICAL_CHECK: [
    ArticleStatus.INITIAL_SCREENING,
    ArticleStatus.MINOR_REVISION,
    ArticleStatus.REJECTED,
  ],
  INITIAL_SCREENING: [
    ArticleStatus.AWAITING_EDITOR_ASSIGNMENT,
    ArticleStatus.REJECTED,
  ],
  AWAITING_EDITOR_ASSIGNMENT: [
    ArticleStatus.AWAITING_REVIEWER_ASSIGNMENT,
    ArticleStatus.REJECTED,
  ],
  AWAITING_REVIEWER_ASSIGNMENT: [
    ArticleStatus.REVIEWER_INVITATION,
    ArticleStatus.AWAITING_DECISION,
  ],
  REVIEWER_INVITATION: [
    ArticleStatus.UNDER_REVIEW,
    ArticleStatus.AWAITING_REVIEWER_ASSIGNMENT,
  ],
  UNDER_REVIEW: [ArticleStatus.REVIEW_COMPLETED],
  REVIEW_COMPLETED: [ArticleStatus.AWAITING_DECISION],
  AWAITING_DECISION: [
    ArticleStatus.ACCEPTED,
    ArticleStatus.MINOR_REVISION,
    ArticleStatus.MAJOR_REVISION,
    ArticleStatus.REJECTED,
  ],
  MINOR_REVISION: [ArticleStatus.RESUBMITTED, ArticleStatus.WITHDRAWN],
  MAJOR_REVISION: [ArticleStatus.RESUBMITTED, ArticleStatus.WITHDRAWN],
  RESUBMITTED: [
    ArticleStatus.TECHNICAL_CHECK,
    ArticleStatus.UNDER_REVIEW,
    ArticleStatus.AWAITING_DECISION,
  ],
  ACCEPTED: [ArticleStatus.IN_PRODUCTION],
  REJECTED: [ArticleStatus.ARCHIVED],
  WITHDRAWN: [ArticleStatus.ARCHIVED],
  IN_PRODUCTION: [ArticleStatus.PUBLISHED],
  PUBLISHED: [ArticleStatus.ARCHIVED],
  ARCHIVED: [],
};

export function canTransition(from: ArticleStatus, to: ArticleStatus): boolean {
  return (ALLOWED_TRANSITIONS[from] || []).includes(to);
}
