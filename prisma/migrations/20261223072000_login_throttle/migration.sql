CREATE TABLE IF NOT EXISTS "LoginThrottle" (
  "id" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "windowStartedAt" TIMESTAMP(3) NOT NULL,
  "lockedUntil" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LoginThrottle_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "LoginThrottle_lockedUntil_idx" ON "LoginThrottle"("lockedUntil");
