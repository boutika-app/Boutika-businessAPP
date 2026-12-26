import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { hashPassword, verifyPassword } from "../../../../server/auth/password";
import { verifyCreatorSessionToken } from "../../../../server/auth/creator-session";
import { recordCreatorAudit } from "../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const schema = z.object({ currentPassword: z.string().min(1).max(256), newPassword: z.string().min(6).max(256) }).strict();

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  if (!email || !token) return NextResponse.json({ error: "Session expirée." }, { status: 401 });

  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Le nouveau mot de passe doit contenir au moins 6 caractères." }, { status: 400 }); }

  try {
    const account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
    if (!account) return NextResponse.json({ error: "Compte créateur introuvable." }, { status: 404 });
    if (!verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion) || !verifyPassword(input.currentPassword, account.passwordHash)) {
      return NextResponse.json({ error: "Session ou mot de passe actuel incorrect." }, { status: 401 });
    }
    await prisma.creatorAccount.update({
      where: { id: "primary" },
      data: { passwordHash: hashPassword(input.newPassword) },
    });
    await recordCreatorAudit(request, email, "CREATOR_PASSWORD_CHANGED", "CreatorAccount", "primary");
    const response = NextResponse.json({ updated: true });
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("boutika_creator", "", {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
      path: "/api/creator", maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Modification du mot de passe impossible." }, { status: 503 });
  }
}
