import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "../../../../server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedSession();
  if (!session) {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  const response = NextResponse.json({ authenticated: true, ...session });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
