import "server-only";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { MURAL_TYPES } from "./kinds";

/** Todos os textos do mural, publicados ou não, com o título da versão em edição. */
export async function listMuralForCms() {
  return db
    .select({ c: schema.contents, title: schema.contentVersions.title, meta: schema.contentVersions.meta })
    .from(schema.contents)
    .leftJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.draftVersionId))
    .where(inArray(schema.contents.type, [...MURAL_TYPES]))
    .orderBy(desc(schema.contents.updatedAt));
}

/** Álbuns cadastrados em Música & Composição, para ligar a canção ao disco. */
export async function listMusicAlbums() {
  return db
    .select({ slug: schema.contents.slug, title: schema.contentVersions.title })
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, sql`coalesce(${schema.contents.publishedVersionId}, ${schema.contents.draftVersionId})`))
    .where(and(eq(schema.contents.vertical, "musica-composicao"), eq(schema.contents.type, "music")))
    .orderBy(schema.contentVersions.title);
}

/** Endereço a partir do título; repete com -2, -3… se já houver um texto do mural com o mesmo. */
export async function freeMuralSlug(title: string): Promise<string> {
  const base = slugify(title).slice(0, 80).replace(/-+$/, "") || "texto";
  const taken = await db
    .select({ slug: schema.contents.slug })
    .from(schema.contents)
    .where(and(inArray(schema.contents.type, [...MURAL_TYPES]), or(eq(schema.contents.slug, base), sql`${schema.contents.slug} like ${`${base}-%`}`)));
  const used = new Set(taken.map((t) => t.slug));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}
