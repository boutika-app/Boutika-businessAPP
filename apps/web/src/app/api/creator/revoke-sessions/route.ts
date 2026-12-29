import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../server/auth/creator-admin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  try {
    await prisma.creatorAccount.update({
      where: { id: "primary" },
      data: { sessionVersion: randomBytes(18).toString("base64url") },
    });
    await recordCreatorAudit(request, email, "CREATOR_SESSIONS_REVOKED", "CreatorAccount", "primary").catch(() => undefined);
    const response = NextResponse.json({ revoked: true });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("boutika_creator", "", {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/api/creator", maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Révocation des sessions impossible." }, { status: 503 });
  }
}
