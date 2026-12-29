import { createHmac, timingSafeEqual } from "node:crypto";

export function createCreatorSessionToken(email: string, passwordHash: string, expiresAt: number, sessionVersion = "1"): string {
  const subject = Buffer.from(email.trim().toLowerCase(), "utf8").toString("base64url");
  const payload = subject + "." + String(expiresAt);
  const signature = createHmac("sha256", passwordHash).update(payload + "." + sessionVersion).digest("base64url");
  return payload + "." + signature;
}

export function verifyCreatorSessionToken(token: string, expectedEmail: string, passwordHash: string, now = Date.now(), sessionVersion = "1"): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [subject, expiry, signature] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(subject) || !/^\d+$/.test(expiry) || !/^[A-Za-z0-9_-]+$/.test(signature)) return false;
  if (Number(expiry) <= now) return false;
  let email: string;
  try {
    email = Buffer.from(subject, "base64url").toString("utf8");
  } catch {
    return false;
  }
  if (email !== expectedEmail.trim().toLowerCase()) return false;
  const payload = subject + "." + expiry;
  const expected = Buffer.from(createHmac("sha256", passwordHash).update(payload + "." + sessionVersion).digest("base64url"));
  const actual = Buffer.from(signature);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
