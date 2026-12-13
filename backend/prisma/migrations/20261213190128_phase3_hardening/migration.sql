-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('PENDING', 'SCANNING', 'CLEAN', 'INFECTED', 'FAILED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "DecisionType" ADD VALUE 'ACCEPT_ORAL';
ALTER TYPE "DecisionType" ADD VALUE 'ACCEPT_POSTER';
ALTER TYPE "DecisionType" ADD VALUE 'ACCEPT_WITH_REVISION';
ALTER TYPE "DecisionType" ADD VALUE 'PENDING_COMMITTEE';

-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "committeeDecision" "DecisionType",
ADD COLUMN     "scientificTrack" TEXT,
ADD COLUMN     "studyTypeKey" TEXT;

-- AlterTable
ALTER TABLE "ArticleFile" ADD COLUMN     "quarantineKey" TEXT,
ADD COLUMN     "scanDetail" TEXT,
ADD COLUMN     "scanEngine" TEXT,
ADD COLUMN     "scanStatus" "ScanStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "scannedAt" TIMESTAMP(3),
ALTER COLUMN "scanClean" SET DEFAULT false;

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "isLocked" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxPossibleScore" DOUBLE PRECISION,
ADD COLUMN     "normalizedScore" DOUBLE PRECISION,
ADD COLUMN     "percentageScore" DOUBLE PRECISION,
ADD COLUMN     "rawScore" DOUBLE PRECISION,
ADD COLUMN     "reopenedById" TEXT,
ADD COLUMN     "reopenedReason" TEXT;

-- AlterTable
ALTER TABLE "ReviewAnswer" ADD COLUMN     "isNotApplicable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ReviewForm" ADD COLUMN     "maxScore" DOUBLE PRECISION NOT NULL DEFAULT 100,
ADD COLUMN     "roundingDigits" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "studyType" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "ReviewQuestion" ADD COLUMN     "description" TEXT,
ADD COLUMN     "descriptionFa" TEXT,
ADD COLUMN     "isOptional" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "maxScore" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "abstractWordLimit" INTEGER NOT NULL DEFAULT 500,
ADD COLUMN     "brandingTagline" TEXT,
ADD COLUMN     "committeeMembers" JSONB,
ADD COLUMN     "scientificTracks" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Asia/Tehran';

-- CreateTable
CREATE TABLE "ReviewDraft" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "recommendation" TEXT,
    "commentsForAuthor" TEXT,
    "confidentialComments" TEXT,
    "answersJson" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FileScanLog" (
    "id" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "status" "ScanStatus" NOT NULL,
    "engine" TEXT NOT NULL,
    "threatName" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FileScanLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderRule" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "daysOffset" INTEGER NOT NULL DEFAULT 2,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReminderRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReminderLog" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReminderLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Certificate" (
    "id" TEXT NOT NULL,
    "certificateNumber" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "articleId" TEXT,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "titleFa" TEXT,
    "recipientName" TEXT NOT NULL,
    "recipientNameFa" TEXT,
    "issuedById" TEXT NOT NULL,
    "signedByName" TEXT NOT NULL,
    "signedByTitle" TEXT NOT NULL,
    "storageKey" TEXT,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "revokedReason" TEXT,
    "revokedAt" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportJob" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "isDryRun" BOOLEAN NOT NULL DEFAULT false,
    "totalRows" INTEGER NOT NULL,
    "importedCount" INTEGER NOT NULL,
    "skippedCount" INTEGER NOT NULL,
    "errorCount" INTEGER NOT NULL,
    "summary" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReviewDraft_assignmentId_key" ON "ReviewDraft"("assignmentId");

-- CreateIndex
CREATE INDEX "FileScanLog_fileId_createdAt_idx" ON "FileScanLog"("fileId", "createdAt");

-- CreateIndex
CREATE INDEX "FileScanLog_tenantId_status_idx" ON "FileScanLog"("tenantId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderRule_tenantId_eventType_key" ON "ReminderRule"("tenantId", "eventType");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderLog_idempotencyKey_key" ON "ReminderLog"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ReminderLog_tenantId_createdAt_idx" ON "ReminderLog"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Certificate_certificateNumber_key" ON "Certificate"("certificateNumber");

-- CreateIndex
CREATE INDEX "Certificate_tenantId_type_idx" ON "Certificate"("tenantId", "type");

-- CreateIndex
CREATE INDEX "Certificate_certificateNumber_idx" ON "Certificate"("certificateNumber");

-- CreateIndex
CREATE INDEX "ImportJob_tenantId_createdAt_idx" ON "ImportJob"("tenantId", "createdAt");

-- AddForeignKey
ALTER TABLE "FileScanLog" ADD CONSTRAINT "FileScanLog_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "ArticleFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderRule" ADD CONSTRAINT "ReminderRule_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderLog" ADD CONSTRAINT "ReminderLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportJob" ADD CONSTRAINT "ImportJob_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
