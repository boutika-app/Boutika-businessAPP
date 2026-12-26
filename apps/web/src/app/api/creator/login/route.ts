import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { verifyPassword } from "../../../../server/auth/password";
import { createCreatorSessionToken } from "../../../../server/auth/creator-session";
import { clearLoginFailures, loginThrottleKey, loginThrottleStatus, registerFailedLogin } from "../../../../server/auth/login-throttle";

export const runtime = "nodejs";
const schema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const bootstrapHash = process.env.DTECH_CREATOR_PASSWORD_HASH;
  if (!email || !bootstrapHash) return NextResponse.json({ error: "Compte créateur non configuré." }, { status: 503 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Identifiants invalides." }, { status: 400 }); }

  const throttleId = loginThrottleKey(request, "creator", input.email);
  try {
    const throttle = await loginThrottleStatus(throttleId);
    if (throttle.blocked) {
      return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, {
        status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds), "Cache-Control": "no-store" },
      });
    }
    if (input.email.trim().toLowerCase() !== email) {
      await registerFailedLogin(throttleId);
      return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
    }

    let account;
    try {
      account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
      const passwordHash = account?.passwordHash ?? bootstrapHash;
      if (!verifyPassword(input.password, passwordHash)) {
        await registerFailedLogin(throttleId);
        return NextResponse.json({ error: "Identifiants incorrects." }, { status: 401 });
      }
      if (!account) {
        account = await prisma.creatorAccount.upsert({
          where: { id: "primary" },
          create: { id: "primary", email, passwordHash: bootstrapHash },
          update: {},
        });
      }
    } catch {
      return NextResponse.json({ error: "Stockage du compte créateur indisponible." }, { status: 503 });
    }

    await clearLoginFailures(throttleId);
    await prisma.creatorAuditLog.create({ data: { actorEmail: email, action: "CREATOR_LOGIN", resource: "CreatorAccount", resourceId: "primary", ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null, userAgent: request.headers.get("user-agent")?.slice(0, 500) || null } }).catch(() => undefined);
    const expiresAt = Date.now() + 60 * 60 * 1000;
    const token = createCreatorSessionToken(email, account.passwordHash, expiresAt, account.sessionVersion);
    const response = NextResponse.json({ authenticated: true, email });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("boutika_creator", token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/api/creator", maxAge: 60 * 60,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Service d’authentification indisponible." }, { status: 503 });
  }
}
