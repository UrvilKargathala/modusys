-- CreateTable
CREATE TABLE "BusinessYear" (
    "year" INTEGER NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessYear_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "CustomerYear" (
    "customerId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerYear_pkey" PRIMARY KEY ("customerId","year")
);

-- CreateTable
CREATE TABLE "ArchitectYear" (
    "architectId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArchitectYear_pkey" PRIMARY KEY ("architectId","year")
);

-- CreateIndex
CREATE INDEX "CustomerYear_year_idx" ON "CustomerYear"("year");

-- CreateIndex
CREATE INDEX "ArchitectYear_year_idx" ON "ArchitectYear"("year");
