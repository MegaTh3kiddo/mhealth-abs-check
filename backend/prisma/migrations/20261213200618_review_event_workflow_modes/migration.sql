-- CreateEnum
CREATE TYPE "StageTriggerCondition" AS ENUM ('ALWAYS', 'AFTER_PREVIOUS_COMPLETE', 'ON_SCORE_DISCREPANCY', 'ON_RECOMMENDATION_CONFLICT', 'ON_BORDERLINE_SCORE', 'MANUAL_BY_EDITOR');

-- CreateEnum
CREATE TYPE "StageKind" AS ENUM ('TRANSLATION_SCREEN', 'HUMAN_REVIEW', 'TIE_BREAKER', 'FINAL_ADJUDICATION');

-- AlterEnum
ALTER TYPE "AiPrecedence" ADD VALUE 'NO_AI';

-- AlterTable
ALTER TABLE "ReviewEvent" ADD COLUMN     "blindMode" TEXT NOT NULL DEFAULT 'DOUBLE_BLIND',
ADD COLUMN     "discrepancyThreshold" DOUBLE PRECISION NOT NULL DEFAULT 15,
ADD COLUMN     "scoringAggregation" TEXT NOT NULL DEFAULT 'AVERAGE',
ADD COLUMN     "templateKey" TEXT;

-- AlterTable
ALTER TABLE "ReviewStage" ADD COLUMN     "allowAiInStage" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "blindBetweenReviewers" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "borderlineMax" DOUBLE PRECISION,
ADD COLUMN     "borderlineMin" DOUBLE PRECISION,
ADD COLUMN     "canSeePreviousStages" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deadlineDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "discrepancyThreshold" DOUBLE PRECISION,
ADD COLUMN     "minRequiredReviewers" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "stageKind" "StageKind" NOT NULL DEFAULT 'HUMAN_REVIEW',
ADD COLUMN     "triggerCondition" "StageTriggerCondition" NOT NULL DEFAULT 'ALWAYS';

-- AlterTable
ALTER TABLE "ReviewStageAssignment" ADD COLUMN     "humanScore" DOUBLE PRECISION,
ADD COLUMN     "recommendation" TEXT,
ADD COLUMN     "triggerReason" TEXT;

-- CreateTable
CREATE TABLE "ReviewStageTrigger" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "discrepancy" DOUBLE PRECISION,
    "averageScore" DOUBLE PRECISION,
    "status" TEXT NOT NULL DEFAULT 'TRIGGERED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewStageTrigger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReviewStageTrigger_articleId_status_idx" ON "ReviewStageTrigger"("articleId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewStageTrigger_stageId_articleId_key" ON "ReviewStageTrigger"("stageId", "articleId");

-- AddForeignKey
ALTER TABLE "ReviewStageTrigger" ADD CONSTRAINT "ReviewStageTrigger_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ReviewStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewStageTrigger" ADD CONSTRAINT "ReviewStageTrigger_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;
