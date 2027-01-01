import { createHash } from "node:crypto";
import { prisma, withDatabaseRetry } from "../infrastructure/prisma";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 8;
const LOCK_MS = 15 * 60 * 1000;

export function loginThrottleKey(request: Request, scope: string, identifier: string): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip")?.trim() || forwarded || "unknown";
  return createHash("sha256").update(scope + ":" + ip + ":" + identifier.trim().toLowerCase()).digest("hex");
}

export async function loginThrottleStatus(id: string): Promise<{ blocked: boolean; retryAfterSeconds: number }> {
  const record = await withDatabaseRetry(() => prisma.loginThrottle.findUnique({ where: { id }, select: { lockedUntil: true } }));
  if (!record?.lockedUntil || record.lockedUntil <= new Date()) return { blocked: false, retryAfterSeconds: 0 };
  return {
    blocked: true,
    retryAfterSeconds: Math.max(1, Math.ceil((record.lockedUntil.getTime() - Date.now()) / 1000)),
  };
}

export async function registerFailedLogin(id: string): Promise<void> {
  const now = new Date();
  const current = await withDatabaseRetry(() => prisma.loginThrottle.findUnique({ where: { id } }));
  if (!current || current.windowStartedAt.getTime() <= now.getTime() - WINDOW_MS) {
    await withDatabaseRetry(() => prisma.loginThrottle.upsert({
      where: { id },
      create: { id, attempts: 1, windowStartedAt: now },
      update: { attempts: 1, windowStartedAt: now, lockedUntil: null },
    }));
    return;
  }
  const updated = await withDatabaseRetry(() => prisma.loginThrottle.update({ where: { id }, data: { attempts: { increment: 1 } } }));
  if (updated.attempts >= MAX_FAILURES) {
    await withDatabaseRetry(() => prisma.loginThrottle.update({ where: { id }, data: { lockedUntil: new Date(now.getTime() + LOCK_MS) } }));
  }
}

export async function clearLoginFailures(id: string): Promise<void> {
  await withDatabaseRetry(() => prisma.loginThrottle.deleteMany({ where: { id } }));
}
