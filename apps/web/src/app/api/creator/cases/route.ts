import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const createSchema = z.object({
  companyName: z.string().trim().min(2).max(140),
  contactName: z.string().trim().max(120).optional().default(""),
  contactEmail: z.union([z.string().trim().email().max(254), z.literal("")]).optional().default(""),
  contactPhone: z.string().trim().max(40).optional().default(""),
  category: z.enum(["SUPPORT", "BILLING", "LICENSE", "SECURITY", "TECHNICAL", "OTHER"]),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  subject: z.string().trim().min(5).max(160),
  description: z.string().trim().min(10).max(5000),
}).strict();

export async function GET(request: NextRequest) {
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
    const cases = await prisma.creatorCase.findMany({
      where: {
        ...(status && status !== "ALL" ? { status } : {}),
        ...(q ? { OR: [{ reference: { contains: q, mode: "insensitive" } }, { companyName: { contains: q, mode: "insensitive" } }, { subject: { contains: q, mode: "insensitive" } }] } : {}),
      },
      orderBy: [{ createdAt: "desc" }],
      take: 200,
    });
    return NextResponse.json({ cases }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible de charger les réclamations." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const email = await getCreatorEmail(request);
  if (!email) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  let input: z.infer<typeof createSchema>;
  try { input = createSchema.parse(await request.json()); }
  catch { return NextResponse.json({ error: "Vérifiez les champs obligatoires et la description." }, { status: 400 }); }
  try {
    const reference = "REC-" + new Date().toISOString().slice(0, 10).replaceAll("-", "") + "-" + randomBytes(2).toString("hex").toUpperCase();
    const item = await prisma.creatorCase.create({ data: {
      reference, companyName: input.companyName, contactName: input.contactName || null,
      contactEmail: input.contactEmail || null, contactPhone: input.contactPhone || null,
      category: input.category, priority: input.priority, subject: input.subject,
      description: input.description, createdBy: email, updatedBy: email,
    } });
    await recordCreatorAudit(request, email, "CASE_CREATED", "CreatorCase", item.id, { reference, category: input.category, priority: input.priority });
    return NextResponse.json({ created: true, case: item }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Création de la réclamation impossible." }, { status: 503 });
  }
}
