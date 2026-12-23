import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../server/infrastructure/prisma";
import { hashSessionToken } from "../../../../server/auth/password";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const jar = await cookies();
  const token = jar.get("boutika_session")?.value;
  if (token) await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });

  const response = NextResponse.json({ loggedOut: true });
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("boutika_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
