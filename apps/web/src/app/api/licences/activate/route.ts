import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../server/infrastructure/prisma";

export const runtime = "nodejs";

const inputSchema = z.object({
  licenseKey: z.string().trim().min(8).max(128),
  deviceKey: z.string().uuid()
}).strict();

export async function POST(request: NextRequest) {
  if (!request.headers.get("origin") || request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine de requête non autorisée." }, { status: 403 });
  }

  let input: z.infer<typeof inputSchema>;
  try {
    input = inputSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Données d'activation invalides." }, { status: 400 });
  }

  const keyHash = createHash("sha256").update(input.licenseKey.toUpperCase()).digest("hex");
  const license = await prisma.license.findUnique({ where: { keyHash } });
  if (!license) return NextResponse.json({ error: "Clé de licence inconnue." }, { status: 404 });
  if (license.expiresAt && license.expiresAt.getTime() <= Date.now()) {
    if (license.status !== "EXPIRED") {
      await prisma.license.update({ where: { id: license.id }, data: { status: "EXPIRED" } });
    }
    return NextResponse.json({ error: "Cette licence a expiré." }, { status: 403 });
  }
  if (license.status === "SUSPENDED" || license.status === "REVOKED" || license.status === "EXPIRED") {
    return NextResponse.json({ error: "Cette licence n'est pas activable." }, { status: 403 });
  }

  if (license.status === "ACTIVE") {
    if (license.activationDeviceId === input.deviceKey) {
      return NextResponse.json({ activated: true, resumed: true, message: "Licence déjà activée sur cet appareil." });
    }
    return NextResponse.json({ error: "Cette licence est déjà activée sur un autre appareil." }, { status: 409 });
  }

  const result = await prisma.license.updateMany({
    where: { id: license.id, status: "PENDING", activationDeviceId: null },
    data: { status: "ACTIVE", activatedAt: new Date(), activationDeviceId: input.deviceKey }
  });
  if (result.count !== 1) {
    return NextResponse.json({ error: "Activation concurrente détectée. Rechargez et vérifiez le statut de la licence." }, { status: 409 });
  }

  return NextResponse.json({ activated: true, resumed: false, message: "Licence activée et liée à cet appareil." });
}
