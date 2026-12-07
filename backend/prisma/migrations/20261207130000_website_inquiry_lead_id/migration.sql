-- Additive only: website receipts now point at the Lead they created.
ALTER TABLE "WebsiteInquiry" ADD COLUMN "leadId" TEXT;
