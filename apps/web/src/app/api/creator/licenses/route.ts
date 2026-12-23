import { randomBytes, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../server/auth/creator-session";

export const runtime = "nodejs";
const schema = z.object({ duration: z.enum(["24h", "48h", "1y", "5y", "indefinite"]) }).strict();

async function authorized(request: NextRequest): Promise<boolean> {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  if (!email || !token) return false;
  const account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
  return Boolean(account && verifyCreatorSessionToken(token, email, account.passwordHash));
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  try {
    if (!(await authorized(request))) {
      return NextResponse.json({ error: "Session créateur expirée. Reconnectez-vous." }, { status: 401 });
    }
    let input: z.infer<typeof schema>;
    try { input = schema.parse(await request.json()); }
    catch { return NextResponse.json({ error: "Durée de licence invalide." }, { status: 400 }); }

    const raw = "BTA-" + randomBytes(16).toString("hex").toUpperCase().match(/.{1,4}/g)!.join("-");
    const durations: Record<Exclude<z.infer<typeof schema>["duration"], "indefinite">, number> = {
      "24h": 86_400_000,
      "48h": 172_800_000,
      "1y": 365 * 86_400_000,
      "5y": 5 * 365 * 86_400_000,
    };
    const expiresAt = input.duration === "indefinite" ? null : new Date(Date.now() + durations[input.duration]);
    await prisma.license.create({
      data: { keyHash: createHash("sha256").update(raw).digest("hex"), status: "PENDING", expiresAt, maxDevices: 1 },
    });
    const response = NextResponse.json({ created: true, licenseKey: raw, duration: input.duration, expiresAt: expiresAt?.toISOString() ?? null });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Émission de licence indisponible. Vérifiez la base de données." }, { status: 503 });
  }
}
