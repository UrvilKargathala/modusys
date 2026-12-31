-- CreateTable
CREATE TABLE "TemplateSnapshot" (
    "year" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "takenById" TEXT,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TemplateSnapshot_pkey" PRIMARY KEY ("year")
);
