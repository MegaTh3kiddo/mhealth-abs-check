import { ArticleStatus } from '@prisma/client';
import { canTransition } from './workflow';

describe('Article Workflow State Machine', () => {
  it('allows valid forward lifecycle transitions', () => {
    expect(canTransition(ArticleStatus.DRAFT, ArticleStatus.SUBMITTED)).toBe(true);
    expect(canTransition(ArticleStatus.SUBMITTED, ArticleStatus.TECHNICAL_CHECK)).toBe(true);
    expect(canTransition(ArticleStatus.AWAITING_DECISION, ArticleStatus.ACCEPTED)).toBe(true);
    expect(canTransition(ArticleStatus.ACCEPTED, ArticleStatus.IN_PRODUCTION)).toBe(true);
    expect(canTransition(ArticleStatus.IN_PRODUCTION, ArticleStatus.PUBLISHED)).toBe(true);
  });

  it('blocks illegal transitions like DRAFT -> ACCEPTED or PUBLISHED -> DRAFT', () => {
    expect(canTransition(ArticleStatus.DRAFT, ArticleStatus.ACCEPTED)).toBe(false);
    expect(canTransition(ArticleStatus.DRAFT, ArticleStatus.PUBLISHED)).toBe(false);
    expect(canTransition(ArticleStatus.PUBLISHED, ArticleStatus.DRAFT)).toBe(false);
    expect(canTransition(ArticleStatus.ARCHIVED, ArticleStatus.SUBMITTED)).toBe(false);
  });
});
