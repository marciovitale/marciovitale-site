import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export async function getSettingUncached<T>(key: string, fallback: T): Promise<T> {
  const rows = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key)).limit(1);
  return (rows[0]?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db
    .insert(schema.siteSettings)
    .values({ key, value: value as object })
    .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value: value as object, updatedAt: new Date() } });
}

export async function flagEnabled(key: string): Promise<boolean> {
  const [f] = await db.select().from(schema.featureFlags).where(eq(schema.featureFlags.key, key));
  return Boolean(f?.enabled);
}
