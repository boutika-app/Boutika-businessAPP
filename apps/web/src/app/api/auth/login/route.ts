import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma, withDatabaseRetry } from "../../../../server/infrastructure/prisma";
import { hashSessionToken, verifyPassword } from "../../../../server/auth/password";
import { clearLoginFailures, loginThrottleKey, loginThrottleStatus, registerFailedLogin } from "../../../../server/auth/login-throttle";
import { offlineLeaseDeadline } from "../../../../server/licensing/offline-lease";

export const runtime = "nodejs";
const schema = z.object({ identifier: z.string().trim().min(1).max(80), password: z.string().min(1).max(200), deviceKey: z.string().uuid() }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Identifiants invalides." }, { status: 400 }); }

  const throttleId = loginThrottleKey(request, "user", input.identifier);
  try {
    const throttle = await loginThrottleStatus(throttleId);
    if (throttle.blocked) {
      return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, {
        status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds), "Cache-Control": "no-store" },
      });
    }

    const user = await withDatabaseRetry(() => prisma.user.findFirst({
      where: { username: { equals: input.identifier, mode: "insensitive" }, status: "ACTIVE" },
      include: { organization: true },
    }));
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      await registerFailedLogin(throttleId);
      return NextResponse.json({ error: "Nom d’utilisateur ou mot de passe incorrect." }, { status: 401 });
    }

    // Prefer the active license that already owns this device. An organization may
    // have more than one active license; an unordered findFirst can select another
    // license and falsely report that this already-authorized device exceeds the limit.
    const activeLicenses = await withDatabaseRetry(() => prisma.license.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      include: { devices: { where: { revokedAt: null }, select: { id: true, deviceKey: true } } },
      orderBy: [{ activatedAt: "desc" }, { createdAt: "desc" }],
    }));
    const activeLicense = activeLicenses.find(license =>
      license.activationDeviceId === input.deviceKey ||
      license.devices.some(device => device.deviceKey === input.deviceKey)
    ) ?? activeLicenses.find(license => license.devices.length < license.maxDevices) ?? activeLicenses[0];
    if (!activeLicense) return NextResponse.json({ error: "La licence de cette entreprise n’est plus active." }, { status: 403 });

    {
      const deviceResult = await withDatabaseRetry(() => prisma.$transaction(async tx => {
        const knownDevice = await tx.device.findUnique({
          where: { deviceKey: input.deviceKey! },
          include: { license: { select: { status: true, expiresAt: true } } },
        });
        if (!knownDevice || knownDevice.organizationId !== user.organizationId ||
            knownDevice.licenseId !== activeLicense.id || knownDevice.revokedAt ||
            knownDevice.license?.status !== "ACTIVE" ||
            (knownDevice.license.expiresAt && knownDevice.license.expiresAt <= new Date())) {
          return { ok: false as const, reason: "Cet appareil doit d’abord être relié à la licence avec une connexion Internet depuis l’écran Licence." };
        }
        await tx.device.update({ where: { id: knownDevice.id }, data: { userId: user.id, lastSeenAt: new Date() } });
        return { ok: true as const };
      }, { isolationLevel: "Serializable" }));

      if (!deviceResult.ok) return NextResponse.json({ error: deviceResult.reason }, { status: 409 });
    }

    await clearLoginFailures(throttleId);
    const token = randomBytes(32).toString("base64url");
    await withDatabaseRetry(() => prisma.session.create({
      data: { userId: user.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
    }));
    const response = NextResponse.json({
      authenticated: true,
      user: { id: user.id, fullName: user.fullName, username: user.username },
      company: { id: user.organization.id, name: user.organization.name, logoUrl: user.organization.logoUrl },
      license: { id: activeLicense.id, expiresAt: activeLicense.expiresAt?.toISOString() ?? null, validatedAt: new Date().toISOString(), offlineUntil: offlineLeaseDeadline(new Date(), activeLicense.expiresAt, Number(process.env.BOUTIKA_OFFLINE_GRACE_HOURS || 72)).toISOString() },
    });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("boutika_session", token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/", maxAge: 30 * 24 * 60 * 60,
    });
    return response;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code ?? "unknown") : "unknown";
    console.error("[auth/login] authentication operation failed", { code, name: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Connexion temporairement indisponible. Réessayez dans quelques secondes." }, {
      status: 503,
      headers: { "Retry-After": "3", "Cache-Control": "no-store" },
    });
  }
}
