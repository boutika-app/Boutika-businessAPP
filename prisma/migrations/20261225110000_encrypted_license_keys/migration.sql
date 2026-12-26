ALTER TABLE "License"
ADD COLUMN "keyEncrypted" TEXT,
ADD COLUMN "keyEncryptionIv" TEXT,
ADD COLUMN "keyEncryptionTag" TEXT;
