"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { bool, guarded, invalidate, optInt, optStr, str, type ActionState } from "@/lib/cms/actions";
import { addFeedLinks } from "@/modules/social/feed";
import { SOCIAL_PROVIDERS } from "@/modules/social/providers";

export async function saveAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("social:write", async (u) => {
      const provider = str(fd, "provider", 30);
      if (!SOCIAL_PROVIDERS[provider]) throw new Error("Rede inválida.");
      const url = str(fd, "url", 500);
      if (!url.startsWith("https://")) throw new Error("URL do perfil deve começar com https://");
      const confirmed = bool(fd, "confirmed");
      const isPublic = bool(fd, "isPublic");
      if (isPublic && !confirmed) throw new Error("Só perfis confirmados pelo titular podem aparecer no site.");
      const values = { provider, handle: str(fd, "handle", 120), url, confirmed, isPublic, showFeed: bool(fd, "showFeed"), sort: optInt(fd, "sort") ?? 0, updatedAt: new Date() };
      await db.insert(schema.socialAccounts).values(values).onConflictDoUpdate({ target: [schema.socialAccounts.provider, schema.socialAccounts.handle], set: values });
      await audit({ actorId: u.userId, action: "social.account_save", entityType: "social_account", diff: { provider, handle: values.handle, confirmed, isPublic } });
    });
    invalidate("social");
    return { message: "Canal salvo." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

/** Coloca publicações já feitas na rede em /nas-redes, a partir dos links. */
export async function addFeedItems(accountId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const r = await guarded("social:publish", async (u) => {
      const out = await addFeedLinks(accountId, str(fd, "links", 20000), optStr(fd, "caption", 300));
      await audit({ actorId: u.userId, action: "social.feed_add", entityType: "social_account", entityId: accountId, diff: { added: out.added } });
      return out;
    });
    invalidate("social");
    const bad = r.rejected.length ? ` Não reconheci como publicação desta rede: ${r.rejected.join(", ")}` : "";
    if (!r.added.length && bad) return { error: bad.trim() };
    return { message: `${r.added.length} publicação(ões) no site.${r.repeated ? ` ${r.repeated} já estava(m) na lista.` : ""}${bad}` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

/** Mostra, oculta ou remove da lista. Nunca mexe na publicação original. */
export async function updateFeedItem(itemId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("social:publish", async (u) => {
      const op = str(fd, "op", 10);
      const where = eq(schema.socialFeedItems.id, itemId);
      if (op === "remove") await db.delete(schema.socialFeedItems).where(where);
      else if (op === "show" || op === "hide") await db.update(schema.socialFeedItems).set({ isPublic: op === "show" }).where(where);
      else throw new Error("Ação inválida.");
      await audit({ actorId: u.userId, action: `social.feed_${op}`, entityType: "social_feed_item", entityId: itemId });
    });
    invalidate("social");
    return { message: "Lista atualizada." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function createPost(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  try {
    id = await guarded("social:write", async (u) => {
      const canonicalUrl = optStr(fd, "canonicalUrl", 500);
      if (canonicalUrl && !canonicalUrl.startsWith("https://")) throw new Error("Link canônico deve ser https.");
      const [p] = await db.insert(schema.socialPosts).values({ title: str(fd, "title", 200), masterText: str(fd, "masterText", 10000), canonicalUrl, createdBy: u.userId }).returning();
      const accounts = fd.getAll("accounts").map(String);
      for (const accountId of accounts) {
        await db.insert(schema.socialVariants).values({ postId: p.id, accountId, text: p.masterText }).onConflictDoNothing();
      }
      await audit({ actorId: u.userId, action: "social.post_create", entityType: "social_post", entityId: p.id });
      return p.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
  redirect(`/cms/social/${id}?ok=Rascunho criado`);
}

export async function saveVariant(postId: string, variantId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("social:write", async (u) => {
      await db.update(schema.socialVariants).set({ text: str(fd, "text", 10000) }).where(and(eq(schema.socialVariants.id, variantId), eq(schema.socialVariants.postId, postId)));
      await audit({ actorId: u.userId, action: "social.variant_save", entityType: "social_post", entityId: postId, diff: { variantId } });
    });
    return { message: "Variante salva." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function postStatus(postId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("social:write", async (u) => {
      const status = str(fd, "status");
      if (!["draft", "approved", "scheduled"].includes(status)) throw new Error("Status inválido.");
      if (status !== "draft" && !can(u.roles, "social:publish")) throw new Error("Aprovar exige papel PUBLISHER ou OWNER.");
      const sched = optStr(fd, "scheduledAt");
      await db.update(schema.socialPosts).set({ status, scheduledAt: sched ? new Date(`${sched}:00-03:00`) : null, approvedBy: status === "draft" ? null : u.userId, updatedAt: new Date() }).where(eq(schema.socialPosts.id, postId));
      await audit({ actorId: u.userId, action: `social.post_${status}`, entityType: "social_post", entityId: postId });
    });
    return { message: "Status atualizado. Agendamento é planejamento editorial: a publicação nesta fase é manual." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

/** Entrega manual assistida: o operador publica na rede e registra a URL real do post. */
export async function markManualPublished(postId: string, variantId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("social:publish", async (u) => {
      const [p] = await db.select().from(schema.socialPosts).where(eq(schema.socialPosts.id, postId));
      if (p.status === "draft") throw new Error("Aprove o post antes de registrar a publicação.");
      const url = str(fd, "publishedUrl", 500);
      if (!url.startsWith("https://")) throw new Error("Informe a URL real do post publicado (https).");
      await db.update(schema.socialVariants).set({ status: "published_manual", manualPublishedUrl: url, publishedAt: new Date() }).where(and(eq(schema.socialVariants.id, variantId), eq(schema.socialVariants.postId, postId)));
      await audit({ actorId: u.userId, action: "social.variant_published_manual", entityType: "social_post", entityId: postId, diff: { variantId, url } });
    });
    return { message: "Publicação registrada." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
