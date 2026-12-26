import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../server/auth/creator-session";
import { recordCreatorAudit } from "../../../../server/auth/creator-admin";

export const runtime = "nodejs";
const inputSchema = z.object({
  provider: z.enum(["VERCEL", "NEON", "GITHUB", "CUSTOM"]),
  kind: z.enum(["APPLICATION", "DATABASE", "FILES", "DOMAIN"]),
  displayName: z.string().trim().min(2).max(100),
  endpointUrl: z.union([z.string().url().max(500), z.literal("")]).optional(),
  credentialRef: z.union([z.string().trim().max(120), z.literal("")]).optional(),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(false)
}).strict();

async function authorized(request: NextRequest) {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  if (!email || !token) return false;
  const account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
  return Boolean(account && verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion));
}
function unauthorized() {
  return NextResponse.json({ error: "Session créateur expirée. Reconnectez-vous." }, { status: 401, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  if (!(await authorized(request))) return unauthorized();
  try {
    const configs = await prisma.infrastructureConfig.findMany({ orderBy: [{ kind: "asc" }, { createdAt: "desc" }] });
    return NextResponse.json({
      configs: configs.map(({ id, provider, kind, displayName, endpointUrl, isDefault, isActive, credentialRef, lastTestAt, lastTestStatus, lastTestMessage, publicConfig, createdAt, updatedAt }) => ({
        id, provider, kind, displayName, endpointUrl, isDefault, isActive, credentialRef, lastTestAt, lastTestStatus, lastTestMessage, publicConfig, createdAt, updatedAt
      }))
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Impossible de charger les configurations d’infrastructure." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  if (!(await authorized(request))) return unauthorized();
  try {
    const input = inputSchema.parse(await request.json());
    const created = await prisma.$transaction(async tx => {
      if (input.isDefault) await tx.infrastructureConfig.updateMany({ where: { kind: input.kind }, data: { isDefault: false } });
      return tx.infrastructureConfig.create({
        data: {
          provider: input.provider, kind: input.kind, displayName: input.displayName,
          endpointUrl: input.endpointUrl || null, credentialRef: input.credentialRef || null,
          isDefault: input.isDefault, isActive: input.isActive
        }
      });
    });
    await recordCreatorAudit(request, process.env.DTECH_CREATOR_EMAIL!.trim().toLowerCase(), "INFRASTRUCTURE_CONFIG_CREATED", "InfrastructureConfig", created.id, { provider: created.provider, kind: created.kind, displayName: created.displayName });
    return NextResponse.json({ created: true, config: { id: created.id, provider: created.provider, kind: created.kind, displayName: created.displayName, endpointUrl: created.endpointUrl, isDefault: created.isDefault, isActive: created.isActive } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Vérifiez les informations de configuration." }, { status: 400 });
    return NextResponse.json({ error: "Enregistrement de la configuration impossible." }, { status: 503 });
  }
}
