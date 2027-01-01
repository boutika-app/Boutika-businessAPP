import { NextResponse } from "next/server";
import { prisma, withDatabaseRetry } from "../../../server/infrastructure/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    await withDatabaseRetry(() => prisma.$queryRaw`SELECT 1`);
    return NextResponse.json({
      status: "ok",
      application: "BOUTIKä",
      database: "ok",
      timestamp,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      status: "degraded",
      application: "BOUTIKä",
      database: "unavailable",
      timestamp,
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
