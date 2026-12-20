import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/lib/db";

export async function upsertSearchDocument(
  tx: Tx,
  doc: { entityType: string; entityId: string; url: string; title: string; summary: string | null; vertical: string | null; body: string },
) {
  await tx
    .insert(schema.searchDocuments)
    .values({ ...doc, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [schema.searchDocuments.entityType, schema.searchDocuments.entityId],
      set: { url: doc.url, title: doc.title, summary: doc.summary, vertical: doc.vertical, body: doc.body, updatedAt: new Date() },
    });
}

export async function removeSearchDocument(tx: Tx, entityType: string, entityId: string) {
  await tx
    .delete(schema.searchDocuments)
    .where(and(eq(schema.searchDocuments.entityType, entityType), eq(schema.searchDocuments.entityId, entityId)));
}

export type SearchHit = { url: string; title: string; summary: string | null; vertical: string | null; entityType: string; rank: number };

/** Índice contém apenas conteúdo publicado/autorizado (escrito no commit da publicação). */
export async function search(q: string, vertical?: string, limit = 30): Promise<SearchHit[]> {
  const term = q.trim().slice(0, 120);
  if (term.length < 2) return [];
  const doc = sql`to_tsvector('portuguese', coalesce(${schema.searchDocuments.title},'') || ' ' || coalesce(${schema.searchDocuments.summary},'') || ' ' || coalesce(${schema.searchDocuments.body},''))`;
  const query = sql`websearch_to_tsquery('portuguese', ${term})`;
  const like = `%${term.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db.execute<SearchHit>(sql`
    select ${schema.searchDocuments.url} as url, ${schema.searchDocuments.title} as title, ${schema.searchDocuments.summary} as summary,
           ${schema.searchDocuments.vertical} as vertical, ${schema.searchDocuments.entityType} as "entityType",
           ts_rank(${doc}, ${query}) as rank
    from ${schema.searchDocuments}
    where (${doc} @@ ${query} or ${schema.searchDocuments.title} ilike ${like})
      ${vertical ? sql`and ${schema.searchDocuments.vertical} = ${vertical}` : sql``}
    order by rank desc, ${schema.searchDocuments.title} asc
    limit ${limit}`);
  return rows.rows;
}
