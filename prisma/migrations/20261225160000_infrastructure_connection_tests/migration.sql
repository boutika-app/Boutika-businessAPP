ALTER TABLE "InfrastructureConfig"
  ADD COLUMN "lastTestAt" TIMESTAMPTZ(6),
  ADD COLUMN "lastTestStatus" BOOLEAN,
  ADD COLUMN "lastTestMessage" TEXT;
