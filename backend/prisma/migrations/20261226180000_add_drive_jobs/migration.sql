-- CreateTable
CREATE TABLE "DriveJob" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'waiting',
    "tries" INTEGER NOT NULL DEFAULT 0,
    "nextTryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT NOT NULL DEFAULT '',
    "driveFileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriveJob_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "CustomerProject" ADD COLUMN "driveFolderId" TEXT;

-- AlterTable
ALTER TABLE "TaskFile" ADD COLUMN "driveJobId" TEXT;

-- CreateIndex
CREATE INDEX "DriveJob_status_nextTryAt_idx" ON "DriveJob"("status", "nextTryAt");

-- CreateIndex
CREATE INDEX "DriveJob_projectId_status_idx" ON "DriveJob"("projectId", "status");

-- CreateIndex
CREATE INDEX "TaskFile_driveJobId_idx" ON "TaskFile"("driveJobId");

-- AddForeignKey
ALTER TABLE "TaskFile" ADD CONSTRAINT "TaskFile_driveJobId_fkey" FOREIGN KEY ("driveJobId") REFERENCES "DriveJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;
