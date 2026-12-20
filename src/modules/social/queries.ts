import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";

/** Só perfis confirmados pelo owner e marcados como públicos. Nada de ícone sem destino. */
export async function listPublicSocialAccounts() {
  "use cache";
  cacheLife("hours");
  cacheTag("social");
  return db
    .select({ id: schema.socialAccounts.id, provider: schema.socialAccounts.provider, handle: schema.socialAccounts.handle, url: schema.socialAccounts.url })
    .from(schema.socialAccounts)
    .where(and(eq(schema.socialAccounts.confirmed, true), eq(schema.socialAccounts.isPublic, true)))
    .orderBy(asc(schema.socialAccounts.sort));
}
