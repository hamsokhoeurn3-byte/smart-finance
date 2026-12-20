import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const cached = globalForPrisma.prisma;

export const prisma =
  cached &&
  "subscriptionPlan" in cached &&
  "blogPost" in cached &&
  "adminAuditLog" in cached &&
  "systemSetting" in cached
    ? cached
    : new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
