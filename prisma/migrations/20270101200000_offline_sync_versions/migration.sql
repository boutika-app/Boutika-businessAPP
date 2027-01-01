-- Persist the server-side version against which an offline stock operation was prepared.
ALTER TABLE "SyncOperation" ADD COLUMN "baseUpdatedAt" TIMESTAMP(3);
