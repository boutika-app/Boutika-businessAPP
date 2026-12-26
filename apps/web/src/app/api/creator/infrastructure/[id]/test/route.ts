import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../../server/infrastructure/prisma";
import { getCreatorEmail, recordCreatorAudit } from "../../../../../../server/auth/creator-admin";

export const runtime = "nodejs";

const providers = {
  VERCEL: { env: "DTECH_VERCEL_API_TOKEN", host: "api.vercel.com", path: "/v2/user" },
  NEON: { env: "DTECH_NEON_API_KEY", host: "console.neon.tech", path: "/api/v2/projects" },
  GITHUB: { env: "DTECH_GITHUB_TOKEN", host: "api.github.com", path: "/user" },
} as const;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  const actor = await getCreatorEmail(request);
  if (!actor) return NextResponse.json({ error: "Session créateur expirée." }, { status: 401 });
  try {
    const { id } = await params;
    const config = await prisma.infrastructureConfig.findUnique({ where: { id } });
    if (!config) return NextResponse.json({ error: "Configuration introuvable." }, { status: 404 });
    if (!(config.provider in providers)) return NextResponse.json({ error: "Aucun test standard n’est disponible pour ce fournisseur." }, { status: 400 });
    const provider = providers[config.provider as keyof typeof providers];
    if (!config.endpointUrl) return NextResponse.json({ error: "Renseignez d’abord l’endpoint API du fournisseur." }, { status: 400 });
    const endpoint = new URL(config.endpointUrl);
    if (
      endpoint.protocol !== "https:" ||
      endpoint.hostname !== provider.host ||
      endpoint.pathname !== provider.path ||
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash
    ) {
      return NextResponse.json({ error: "Utilisez uniquement l’endpoint HTTPS officiel de vérification du fournisseur, sans paramètres ni redirection personnalisée." }, { status: 400 });
    }
    const expectedRef = provider.env;
    if (config.credentialRef && config.credentialRef !== expectedRef) {
      return NextResponse.json({ error: "La référence attendue est " + expectedRef + "." }, { status: 400 });
    }
    const token = process.env[provider.env];
    if (!token) {
      const message = "Variable serveur " + provider.env + " non configurée.";
      await prisma.infrastructureConfig.update({ where: { id }, data: { lastTestAt: new Date(), lastTestStatus: false, lastTestMessage: message } });
      await recordCreatorAudit(request, actor, "INFRASTRUCTURE_CONNECTION_TESTED", "InfrastructureConfig", id, { success: false, reason: "MISSING_CREDENTIAL" });
      return NextResponse.json({ success: false, message, error: message }, { status: 409 });
    }
    const response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Authorization: "Bearer " + token,
        Accept: config.provider === "GITHUB" ? "application/vnd.github+json" : "application/json",
        ...(config.provider === "GITHUB" ? { "X-GitHub-Api-Version": "2022-11-28" } : {}),
      },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    const success = response.ok;
    const message = success ? "Connexion vérifiée (HTTP " + response.status + ")." : "Le fournisseur a répondu avec HTTP " + response.status + ".";
    await prisma.infrastructureConfig.update({ where: { id }, data: { lastTestAt: new Date(), lastTestStatus: success, lastTestMessage: message } });
    await recordCreatorAudit(request, actor, "INFRASTRUCTURE_CONNECTION_TESTED", "InfrastructureConfig", id, { success, statusCode: response.status });
    return NextResponse.json({ success, statusCode: response.status, message }, { status: success ? 200 : 502, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "Le test a dépassé le délai de 8 secondes." : "Connexion au fournisseur impossible.";
    return NextResponse.json({ success: false, error: message, message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
