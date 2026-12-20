import { sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export async function resetDb() {
  const tables = await db.execute<{ tablename: string }>(sql`select tablename from pg_tables where schemaname = 'public'`);
  const names = tables.rows.map((r) => `"${r.tablename}"`).join(", ");
  // TRUNCATE não dispara triggers de DELETE (forbid_delete), apropriado apenas em teste.
  await db.execute(sql.raw(`truncate ${names} restart identity cascade`));
}

let seq = 0;

/** Fixture explícita de teste: obra original publicada com SKU vendável. Não é conteúdo real. */
export async function makeSellableOriginal(priceMinor = 150_000) {
  seq++;
  const [art] = await db
    .insert(schema.artworks)
    .values({ inventoryCode: `TEST-${seq}-${Date.now()}`, slug: `teste-${seq}-${Date.now()}`, provisionalTitle: `Obra de teste ${seq}`, status: "published", rightsStatus: "cleared", isPublic: true })
    .returning();
  const [sku] = await db
    .insert(schema.skus)
    .values({ code: `SKU-${art.inventoryCode}`, kind: "original", artworkId: art.id, title: `Obra de teste ${seq} (original)`, saleApproved: true, inquiryOnly: false, active: true })
    .returning();
  await db.insert(schema.skuPrices).values({ skuId: sku.id, currency: "BRL", amountMinor: priceMinor });
  const [unit] = await db.insert(schema.inventoryUnits).values({ skuId: sku.id, artworkId: art.id }).returning();
  return { art, sku, unit };
}

export const TEST_SHIPPING = { currency: "BRL" as const, flatMinor: 5_000, countries: ["BR"] };
