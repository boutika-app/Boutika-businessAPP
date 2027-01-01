import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "../infrastructure/prisma";
import { verifyCreatorSessionToken } from "./creator-session";

export async function getCreatorEmail(request: NextRequest): Promise<string | null> {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  if (!email || !token) return null;
  const account = await prisma.creatorAccount.findUnique({ where: { id: "primary" } });
  return account && verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion) ? email : null;
}

export async function createCreatorAudit(
  client: Pick<Prisma.TransactionClient, "creatorAuditLog">,
  request: NextRequest,
  actorEmail: string,
  action: string,
  resource: string,
  resourceId?: string,
  metadata?: Record<string, string | number | boolean | null>
) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return client.creatorAuditLog.create({
    data: {
      actorEmail,
      action,
      resource,
      resourceId: resourceId || null,
      metadata: metadata || undefined,
      ipAddress: forwarded || request.headers.get("x-real-ip") || null,
      userAgent: request.headers.get("user-agent")?.slice(0, 500) || null,
    },
  });
}

export async function recordCreatorAudit(
  request: NextRequest,
  actorEmail: string,
  action: string,
  resource: string,
  resourceId?: string,
  metadata?: Record<string, string | number | boolean | null>
) {
  return createCreatorAudit(prisma, request, actorEmail, action, resource, resourceId, metadata);
}
