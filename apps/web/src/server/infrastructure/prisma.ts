import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { boutikaPrisma?: PrismaClient };

export const prisma = globalForPrisma.boutikaPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.boutikaPrisma = prisma;
