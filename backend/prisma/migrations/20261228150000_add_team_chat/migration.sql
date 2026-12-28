-- CreateTable
CREATE TABLE "TeamMessage" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'chat',
    "senderId" TEXT NOT NULL,
    "text" TEXT,
    "mentionedUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "audioKey" TEXT,
    "durationSec" INTEGER,
    "imageKeys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "imageNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pdfKey" TEXT,
    "pdfName" TEXT,
    "pdfSize" INTEGER,
    "customerId" TEXT,
    "ticketMessageId" TEXT,
    "replyToId" TEXT,
    "replyToTaskId" TEXT,
    "replyToServiceId" TEXT,
    "taskIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamChatRead" (
    "userId" TEXT NOT NULL,
    "lastReadAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamChatRead_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "TeamMessage_createdAt_idx" ON "TeamMessage"("createdAt");

-- CreateIndex
CREATE INDEX "TeamMessage_customerId_createdAt_idx" ON "TeamMessage"("customerId", "createdAt");

-- AddForeignKey
ALTER TABLE "TeamMessage" ADD CONSTRAINT "TeamMessage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
