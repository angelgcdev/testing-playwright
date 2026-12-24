import { PrismaClient } from "@prisma/client";

const scope = globalThis as typeof globalThis & { db?: PrismaClient };
export const db = (scope.db ??= new PrismaClient());
