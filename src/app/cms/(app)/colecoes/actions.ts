"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { bool, guarded, invalidate, optInt, optStr, str, type ActionState } from "@/lib/cms/actions";
import { SLUG_RE } from "@/lib/slug";

function values(fd: FormData) {
  const slug = str(fd, "slug", 96);
  if (!SLUG_RE.test(slug)) throw new Error("Slug inválido.");
  return { slug, title: str(fd, "title", 200), summary: optStr(fd, "summary", 600), bodyMd: str(fd, "bodyMd", 50000), curatorialNote: optStr(fd, "curatorialNote", 1000), sort: optInt(fd, "sort") ?? 0, featured: bool(fd, "featured"), coverAssetId: optStr(fd, "coverAssetId", 36) };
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
      await db.update(schema.collections).set({ ...values(fd), isPublic, updatedAt: new Date() }).where(eq(schema.collections.id, id));
      await audit({ actorId: u.userId, action: "collection.update", entityType: "collection", entityId: id, diff: { isPublic } });
    });
    invalidate("art");
    return { message: "Coleção salva." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
