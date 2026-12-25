import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function extractSchema(connectionString?: string): string | undefined {
  if (!connectionString) return undefined;

  try {
    const parsed = new URL(connectionString);
    const schema = parsed.searchParams.get("schema")?.trim();
    if (schema) return schema;
  } catch {
    // Fallback para URLs de socket Unix sem authority/host padrão
    const match = connectionString.match(/[?&]schema=([^&]+)/);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim() || undefined;
    }
  }

  return undefined;
}

export function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  const max = Number(process.env.PG_POOL_MAX) || 5;
  const schema = extractSchema(connectionString);

  const adapter = new PrismaPg(
    {
      connectionString,
      max,
    },
    schema ? { schema } : undefined,
  );

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
