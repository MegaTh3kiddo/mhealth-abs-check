-- CreateEnum
CREATE TYPE "AiPrecedence" AS ENUM ('AI_FIRST', 'AI_SECOND', 'AI_ADVISORY');

-- CreateEnum
CREATE TYPE "AiRevealPolicy" AS ENUM ('ALWAYS_SHOW', 'SHOW_AFTER_HUMAN_CHECK', 'NEVER_SHOW');

-- CreateTable
CREATE TABLE "AiConfiguration" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL DEFAULT 'https://api.gapgpt.ir/v1/chat/completions',
    "model" TEXT NOT NULL DEFAULT 'gapgpt-deepseek-v4.1-flash',
    "encryptedApiKey" TEXT,
    "temperature" DOUBLE PRECISION NOT NULL DEFAULT 0.1,
    "precedence" "AiPrecedence" NOT NULL DEFAULT 'AI_FIRST',
    "customSystemPrompt" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiEvaluation" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "studyTypeKey" TEXT NOT NULL,
    "modelUsed" TEXT NOT NULL,
    "precedence" "AiPrecedence" NOT NULL,
    "rawScore" DOUBLE PRECISION NOT NULL,
    "ceilingScore" DOUBLE PRECISION NOT NULL,
    "percentage" DOUBLE PRECISION NOT NULL,
    "criteriaScoresJson" JSONB NOT NULL,
    "summaryJson" JSONB NOT NULL,
    "rawResponseJson" JSONB NOT NULL,
    "evaluatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewEvent" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameFa" TEXT,
    "description" TEXT,
    "aiPrecedence" "AiPrecedence" NOT NULL DEFAULT 'AI_FIRST',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewStage" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "nameFa" TEXT,
    "targetRoleCode" TEXT NOT NULL DEFAULT 'TRANSLATOR',
    "showAuthorIdentity" BOOLEAN NOT NULL DEFAULT false,
    "aiRevealPolicy" "AiRevealPolicy" NOT NULL DEFAULT 'SHOW_AFTER_HUMAN_CHECK',
    "visibleFields" TEXT[] DEFAULT ARRAY['titleFa', 'titleEn', 'abstract', 'keywords', 'category']::TEXT[],
    "requirePreCheck" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ReviewStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewStageAssignment" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "assigneeId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "firstPassCheckedAt" TIMESTAMP(3),
    "translatedTitleFa" TEXT,
    "translatedAbstractFa" TEXT,
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReviewStageAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AiConfiguration_tenantId_key" ON "AiConfiguration"("tenantId");

-- CreateIndex
CREATE INDEX "AiEvaluation_tenantId_articleId_createdAt_idx" ON "AiEvaluation"("tenantId", "articleId", "createdAt");

-- CreateIndex
CREATE INDEX "ReviewEvent_tenantId_isActive_idx" ON "ReviewEvent"("tenantId", "isActive");

-- CreateIndex
CREATE INDEX "ReviewStage_eventId_order_idx" ON "ReviewStage"("eventId", "order");

-- CreateIndex
CREATE INDEX "ReviewStageAssignment_assigneeId_status_idx" ON "ReviewStageAssignment"("assigneeId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewStageAssignment_stageId_articleId_assigneeId_key" ON "ReviewStageAssignment"("stageId", "articleId", "assigneeId");

-- AddForeignKey
ALTER TABLE "AiConfiguration" ADD CONSTRAINT "AiConfiguration_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiEvaluation" ADD CONSTRAINT "AiEvaluation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiEvaluation" ADD CONSTRAINT "AiEvaluation_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewEvent" ADD CONSTRAINT "ReviewEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewStage" ADD CONSTRAINT "ReviewStage_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ReviewEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewStageAssignment" ADD CONSTRAINT "ReviewStageAssignment_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ReviewStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewStageAssignment" ADD CONSTRAINT "ReviewStageAssignment_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;
