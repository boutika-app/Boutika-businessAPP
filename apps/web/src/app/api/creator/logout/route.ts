import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const response = NextResponse.json({ loggedOut: true });
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set("boutika_creator", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/creator",
    maxAge: 0,
  });
  return response;
}
