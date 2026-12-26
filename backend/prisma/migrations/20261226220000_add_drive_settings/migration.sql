-- CreateTable
CREATE TABLE "DriveSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "mode" TEXT NOT NULL DEFAULT 'off',
    "customerIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriveSettings_pkey" PRIMARY KEY ("id")
);
