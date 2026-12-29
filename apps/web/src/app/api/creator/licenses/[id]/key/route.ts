import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../server/infrastructure/prisma";
import { verifyCreatorSessionToken } from "../../../../../../server/auth/creator-session";
import { decryptLicenseKey } from "../../../../../../server/licensing/license-key-crypto";
import { recordCreatorAudit } from "../../../../../../server/auth/creator-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = process.env.DTECH_CREATOR_EMAIL?.trim().toLowerCase();
  const token = request.cookies.get("boutika_creator")?.value;
  const account = email && token ? await prisma.creatorAccount.findUnique({ where: { id: "primary" } }) : null;
  if (!email || !token || !account || !verifyCreatorSessionToken(token, email, account.passwordHash, Date.now(), account.sessionVersion)) {
    return NextResponse.json({ error: "Session créateur requise." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const { id } = await params;
    const license = await prisma.license.findUnique({ where: { id } });
    if (!license) return NextResponse.json({ error: "Licence introuvable." }, { status: 404 });
    if (!license.keyEncrypted || !license.keyEncryptionIv || !license.keyEncryptionTag) {
      return NextResponse.json({ error: "Cette licence a été créée avant le stockage chiffré des clés. Sa clé originale ne peut pas être récupérée." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const licenseKey = decryptLicenseKey({
      keyEncrypted: license.keyEncrypted,
      keyEncryptionIv: license.keyEncryptionIv,
      keyEncryptionTag: license.keyEncryptionTag
    });
    await recordCreatorAudit(request, email, "LICENSE_KEY_VIEWED", "License", license.id, { organizationId: license.organizationId });
    if (license.organizationId) {
      await prisma.auditLog.create({
        data: {
          organizationId: license.organizationId,
          action: "CREATOR_LICENSE_KEY_VIEWED",
          resource: "License",
          resourceId: license.id,
          metadata: { access: "creator_console" }
        }
      });
    }
    return NextResponse.json({ licenseKey }, { headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
  } catch {
    return NextResponse.json({ error: "Impossible de déchiffrer la clé. Vérifiez la configuration de chiffrement." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
