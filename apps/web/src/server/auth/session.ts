import { cookies } from "next/headers";
import { prisma } from "../infrastructure/prisma";
import { hashSessionToken } from "./password";

export async function getAuthenticatedSession() {
  const token = (await cookies()).get("boutika_session")?.value;
  if (!token) return null;

  const now = new Date();
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: {
      user: {
        include: {
          organization: {
            include: {
              licenses: {
                where: { status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  if (!session || session.expiresAt <= now || session.user.status !== "ACTIVE") return null;
  if (session.user.organization.licenses.length === 0) return null;

  return {
    user: { id: session.user.id, fullName: session.user.fullName, username: session.user.username },
    company: {
      id: session.user.organization.id,
      name: session.user.organization.name,
      logoUrl: session.user.organization.logoUrl,
    },
  };
}
