ALTER TABLE "License"
ADD COLUMN "termsAcceptedAt" TIMESTAMPTZ(6),
ADD COLUMN "termsVersion" TEXT,
ADD COLUMN "termsAcceptedDeviceId" TEXT;
