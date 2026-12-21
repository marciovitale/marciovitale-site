"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { bool, guarded, invalidate, optInt, optStr, str, type ActionState } from "@/lib/cms/actions";
import { SLUG_RE } from "@/lib/slug";
import { removeSearchDocument, upsertSearchDocument } from "@/modules/search/service";

const COLLECTION_CODE_RE = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;

function values(fd: FormData) {
  const slug = str(fd, "slug", 96);
  if (!SLUG_RE.test(slug)) throw new Error("Slug inválido.");
  const code = str(fd, "code", 32).toUpperCase();
  if (!COLLECTION_CODE_RE.test(code)) throw new Error("Código inválido: use letras, números e hífen (ex.: MV-GC).");
  return { code, slug, title: str(fd, "title", 200), summary: optStr(fd, "summary", 600), bodyMd: str(fd, "bodyMd", 50000), curatorialNote: optStr(fd, "curatorialNote", 1000), sort: optInt(fd, "sort") ?? 0, featured: bool(fd, "featured"), coverAssetId: optStr(fd, "coverAssetId", 36) };
}

export async function createCollection(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  try {
    id = await guarded("art:write", async (u) => {
      const [c] = await db.insert(schema.collections).values(values(fd)).returning();
      await audit({ actorId: u.userId, action: "collection.create", entityType: "collection", entityId: c.id });
      return c.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
  redirect(`/cms/colecoes/${id}?ok=Coleção criada (não pública)`);
}

export async function updateCollection(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const isPublic = bool(fd, "isPublic");
      if (isPublic && !can(u.roles, "art:publish")) throw new Error("Publicar exige papel PUBLISHER ou OWNER.");
      const v = values(fd);
      const [before] = await db.select({ slug: schema.collections.slug }).from(schema.collections).where(eq(schema.collections.id, id));
      await db.update(schema.collections).set({ ...v, isPublic, updatedAt: new Date() }).where(eq(schema.collections.id, id));
      if (before && before.slug !== v.slug) await rememberOldSlug(id, before.slug, v.slug);
      await syncSearch(id);
      await audit({ actorId: u.userId, action: "collection.update", entityType: "collection", entityId: id, diff: { isPublic } });
    });
    invalidate("art");
    return { message: "Coleção salva." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

/** O endereço antigo da coleção passa a redirecionar para o novo. */
async function rememberOldSlug(id: string, oldSlug: string, newSlug: string) {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.slugRedirects)
      .values({ entityType: "collection", oldSlug, entityId: id })
      .onConflictDoUpdate({ target: [schema.slugRedirects.entityType, schema.slugRedirects.oldSlug], set: { entityId: id, createdAt: new Date() } });
    await tx.delete(schema.slugRedirects).where(and(eq(schema.slugRedirects.entityType, "collection"), eq(schema.slugRedirects.oldSlug, newSlug)));
  });
}

async function syncSearch(id: string) {
  const [c] = await db.select().from(schema.collections).where(eq(schema.collections.id, id));
  await db.transaction(async (tx) => {
    if (c?.isPublic) {
      await upsertSearchDocument(tx, { entityType: "collection", entityId: c.id, url: `/galeria/colecoes/${c.slug}`, title: c.title, summary: c.summary, vertical: "design-ilustracao", body: [c.code, c.bodyMd, c.curatorialNote].filter(Boolean).join(" ") });
    } else {
      await removeSearchDocument(tx, "collection", id);
    }
  });
}
