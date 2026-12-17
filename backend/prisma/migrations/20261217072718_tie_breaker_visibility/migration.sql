-- AlterTable
ALTER TABLE "ReviewAssignment" ADD COLUMN     "assignmentNote" TEXT,
ADD COLUMN     "assignmentRole" TEXT NOT NULL DEFAULT 'PRIMARY',
ADD COLUMN     "canSeeAiResults" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canSeePriorHumanReviews" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ReviewerInvitation" ADD COLUMN     "assignmentNote" TEXT,
ADD COLUMN     "assignmentRole" TEXT NOT NULL DEFAULT 'PRIMARY',
ADD COLUMN     "canSeeAiResults" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "canSeePriorHumanReviews" BOOLEAN NOT NULL DEFAULT false;
