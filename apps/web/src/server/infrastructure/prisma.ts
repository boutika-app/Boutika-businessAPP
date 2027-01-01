import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { boutikaPrisma?: PrismaClient };

export const prisma = globalForPrisma.boutikaPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.boutikaPrisma = prisma;

const RETRYABLE_PRISMA_CODES = new Set(["P1001", "P1002", "P1017", "P2024", "P2028", "P2034"]);

function isTransientDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  if (typeof candidate.code === "string" && RETRYABLE_PRISMA_CODES.has(candidate.code)) return true;
  const message = typeof candidate.message === "string" ? candidate.message : "";
  return /ECONNRESET|ETIMEDOUT|EHOSTUNREACH|socket hang up|connection terminated|connection closed|can't reach database server|connection pool timeout/i.test(message);
}

/** Retry only transient Neon/network/pool failures; never retry validation or business-rule errors. */
export async function withDatabaseRetry<T>(operation: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDatabaseError(error) || attempt === attempts - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
  throw lastError;
}
