import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";

export type PublicContent = {
  id: string;
  type: string;
  vertical: string;
  slug: string;
  title: string;
  summary: string | null;
  bodyMd: string;
  tags: string[];
  meta: Record<string, unknown>;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date | null;
};

const publicSelect = {
  id: schema.contents.id,
  type: schema.contents.type,
  vertical: schema.contents.vertical,
  slug: schema.contents.slug,
  title: schema.contentVersions.title,
  summary: schema.contentVersions.summary,
  bodyMd: schema.contentVersions.bodyMd,
  tags: schema.contentVersions.tags,
  meta: schema.contentVersions.meta,
  seoTitle: schema.contentVersions.seoTitle,
  seoDescription: schema.contentVersions.seoDescription,
  publishedAt: schema.contents.publishedAt,
};

/** Somente conteúdo publicado: junta pela versão publicada, nunca pelo rascunho. */
export async function listPublished(filter: { vertical?: string; type?: string; limit?: number } = {}): Promise<PublicContent[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("content");
  const conds = [eq(schema.contents.status, "published")];
  if (filter.vertical) conds.push(eq(schema.contents.vertical, filter.vertical as never));
  if (filter.type) conds.push(eq(schema.contents.type, filter.type as never));
  const rows = await db
    .select(publicSelect)
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.publishedVersionId))
    .where(and(...conds))
    .orderBy(desc(schema.contents.publishedAt))
    .limit(filter.limit ?? 50);
  return rows as PublicContent[];
}

export async function getPublished(vertical: string, slug: string): Promise<PublicContent | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("content", `content:${vertical}:${slug}`);
  const rows = await db
    .select(publicSelect)
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.publishedVersionId))
    .where(and(eq(schema.contents.status, "published"), eq(schema.contents.vertical, vertical as never), eq(schema.contents.slug, slug)))
    .limit(1);
  return (rows[0] as PublicContent) ?? null;
}

/** Páginas institucionais publicadas (tipo page), com onde cada uma deve aparecer (meta.showInFooter, meta.section). */
export async function listPublishedPages(): Promise<PublicContent[]> {
  return listPublished({ type: "page", vertical: "geral", limit: 100 });
}

export type PagePlacement = { showInFooter: boolean; section: string | null };
export function pagePlacement(meta: Record<string, unknown> | null | undefined): PagePlacement {
  const m = meta ?? {};
  return { showInFooter: m.showInFooter === true, section: typeof m.section === "string" && m.section ? m.section : null };
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  "use cache";
  cacheLife("hours");
  cacheTag("settings");
  const rows = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key)).limit(1);
  return (rows[0]?.value as T) ?? fallback;
}
