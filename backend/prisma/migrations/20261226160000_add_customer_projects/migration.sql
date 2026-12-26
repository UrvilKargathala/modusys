-- CreateTable
CREATE TABLE "CustomerProject" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerProject_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "TaskFile" ADD COLUMN "docType" TEXT,
ADD COLUMN "product" TEXT,
ADD COLUMN "projectId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CustomerProject_customerId_name_key" ON "CustomerProject"("customerId", "name");

-- CreateIndex
CREATE INDEX "TaskFile_projectId_idx" ON "TaskFile"("projectId");

-- AddForeignKey
ALTER TABLE "TaskFile" ADD CONSTRAINT "TaskFile_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "CustomerProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
