import "server-only";
import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/lib/db";
import { audit } from "@/lib/audit";
import { SLUG_RE } from "@/lib/slug";
import { canTransition, InvalidTransitionError, type ContentStatus } from "./workflow";
import type { ContentType } from "./verticals";
import { isMuralType, MURAL_TYPES } from "@/modules/mural/kinds";
import { publicPathFor } from "./paths";
export { publicPathFor };
import { upsertSearchDocument, removeSearchDocument } from "@/modules/search/service";

export type DraftInput = {
  title: string;
  summary?: string | null;
  bodyMd: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  tags?: string[];
  meta?: Record<string, unknown>;
};


export async function createContent(
  input: { type: ContentType; vertical: string; slug: string } & DraftInput,
  actorId: string | null,
) {
  if (!SLUG_RE.test(input.slug)) throw new Error("slug inválido");
  return db.transaction(async (tx) => {
    if (isMuralType(input.type)) {
      // As três formas do mural dividem o endereço /mural/<slug>: a trava serializa a checagem entre elas.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('mural-slug'))`);
      const taken = await tx.select({ id: schema.contents.id }).from(schema.contents).where(and(inArray(schema.contents.type, [...MURAL_TYPES]), eq(schema.contents.slug, input.slug)));
      if (taken.length) throw new Error("Já existe um texto do mural com este endereço.");
    }
    const [content] = await tx
      .insert(schema.contents)
      .values({ type: input.type, vertical: input.vertical as never, slug: input.slug })
      .returning();
    const [version] = await tx
      .insert(schema.contentVersions)
      .values({ contentId: content.id, versionNo: 1, ...draftValues(input), createdBy: actorId })
      .returning();
    await tx.update(schema.contents).set({ draftVersionId: version.id }).where(eq(schema.contents.id, content.id));
    await audit({ actorId, action: "content.create", entityType: "content", entityId: content.id, diff: { slug: input.slug } }, tx);
    return content;
  });
}

function draftValues(input: DraftInput) {
  return {
    title: input.title,
    summary: input.summary ?? null,
    bodyMd: input.bodyMd,
    seoTitle: input.seoTitle ?? null,
    seoDescription: input.seoDescription ?? null,
    tags: input.tags ?? [],
    meta: input.meta ?? {},
  };
}

async function lockContent(tx: Tx, id: string) {
  const rows = await tx.select().from(schema.contents).where(eq(schema.contents.id, id)).for("update");
  if (!rows[0]) throw new Error("conteúdo não encontrado");
  return rows[0];
}

/**
 * Salvar sempre cria uma nova versão (histórico com restauração). A versão publicada
 * continua sendo servida até nova publicação aprovada.
 */
export async function saveDraft(contentId: string, input: DraftInput, actorId: string | null) {
  return db.transaction(async (tx) => {
    const c = await lockContent(tx, contentId);
    const [{ max }] = await tx
      .select({ max: sql<number>`coalesce(max(${schema.contentVersions.versionNo}), 0)` })
      .from(schema.contentVersions)
      .where(eq(schema.contentVersions.contentId, contentId));
    const [version] = await tx
      .insert(schema.contentVersions)
      .values({ contentId, versionNo: Number(max) + 1, ...draftValues(input), createdBy: actorId })
      .returning();
    const nextStatus: ContentStatus = c.status === "archived" || c.status === "published" ? "draft" : (c.status as ContentStatus);
    await tx
      .update(schema.contents)
      .set({ draftVersionId: version.id, status: nextStatus === "in_review" || nextStatus === "approved" || nextStatus === "scheduled" ? "draft" : nextStatus, updatedAt: new Date() })
      .where(eq(schema.contents.id, contentId));
    await audit({ actorId, action: "content.save_draft", entityType: "content", entityId: contentId, diff: { versionNo: version.versionNo } }, tx);
    return version;
  });
}

export async function transition(contentId: string, to: ContentStatus, actorId: string | null, opts: { scheduleAt?: Date } = {}) {
  return db.transaction(async (tx) => {
    const c = await lockContent(tx, contentId);
    const from = c.status as ContentStatus;
    if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
    if (to === "published") return publishLocked(tx, c, actorId);
    if (to === "scheduled") {
      if (!opts.scheduleAt || opts.scheduleAt.getTime() <= Date.now()) throw new Error("data de agendamento deve estar no futuro");
      await tx.update(schema.contents).set({ status: "scheduled", scheduleAt: opts.scheduleAt, updatedAt: new Date() }).where(eq(schema.contents.id, contentId));
    } else if (to === "archived") {
      await tx.update(schema.contents).set({ status: "archived", publishedVersionId: null, updatedAt: new Date() }).where(eq(schema.contents.id, contentId));
      await removeSearchDocument(tx, "content", contentId);
    } else {
      await tx.update(schema.contents).set({ status: to, scheduleAt: null, updatedAt: new Date() }).where(eq(schema.contents.id, contentId));
    }
    await audit({ actorId, action: `content.${to}`, entityType: "content", entityId: contentId, diff: { from, to } }, tx);
    return { ...c, status: to };
  });
}

/**
 * "Publicar" em um passo só, para quem já tem permissão de publicar: percorre as mesmas etapas do fluxo
 * editorial (revisão → aprovado → publicado), com auditoria de cada uma.
 */
export async function publishNow(contentId: string, actorId: string | null) {
  const next: Partial<Record<ContentStatus, ContentStatus>> = { archived: "draft", draft: "in_review", in_review: "approved", approved: "published", scheduled: "published" };
  const [c] = await db.select({ status: schema.contents.status }).from(schema.contents).where(eq(schema.contents.id, contentId));
  if (!c) throw new Error("conteúdo não encontrado");
  for (let to = next[c.status as ContentStatus]; to; to = next[to]) await transition(contentId, to, actorId);
}

async function publishLocked(tx: Tx, c: typeof schema.contents.$inferSelect, actorId: string | null) {
  if (!c.draftVersionId) throw new Error("sem versão para publicar");
  const now = new Date();
  const [v] = await tx.select().from(schema.contentVersions).where(eq(schema.contentVersions.id, c.draftVersionId));
  if (!v.publishedAt) {
    await tx.update(schema.contentVersions).set({ publishedAt: now }).where(eq(schema.contentVersions.id, v.id));
  }
  await tx
    .update(schema.contents)
    .set({ status: "published", publishedVersionId: v.id, publishedAt: c.publishedAt ?? now, scheduleAt: null, updatedAt: now })
    .where(eq(schema.contents.id, c.id));
  await upsertSearchDocument(tx, {
    entityType: "content",
    entityId: c.id,
    url: publicPathFor(c),
    title: v.title,
    summary: v.summary,
    vertical: c.vertical,
    body: v.bodyMd,
  });
  await audit({ actorId, action: "content.published", entityType: "content", entityId: c.id, diff: { versionNo: v.versionNo } }, tx);
  return { ...c, status: "published" as const, publishedVersionId: v.id };
}

/** Restaura uma versão antiga como NOVA versão de rascunho. */
export async function restoreVersion(contentId: string, versionId: string, actorId: string | null) {
  const [v] = await db
    .select()
    .from(schema.contentVersions)
    .where(and(eq(schema.contentVersions.id, versionId), eq(schema.contentVersions.contentId, contentId)));
  if (!v) throw new Error("versão não encontrada");
  return saveDraft(contentId, { title: v.title, summary: v.summary, bodyMd: v.bodyMd, seoTitle: v.seoTitle, seoDescription: v.seoDescription, tags: v.tags, meta: v.meta as Record<string, unknown> }, actorId);
}

/** Job idempotente: publica conteúdos agendados cujo horário passou. Retorna slugs publicados. */
export async function publishDueScheduled(now = new Date()) {
  const due = await db
    .select({ id: schema.contents.id })
    .from(schema.contents)
    .where(and(eq(schema.contents.status, "scheduled"), lte(schema.contents.scheduleAt, now)));
  const published: string[] = [];
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const c = await lockContent(tx, id);
      if (c.status !== "scheduled" || !c.scheduleAt || c.scheduleAt > now) return; // já processado por outra execução
      await publishLocked(tx, c, null);
      published.push(c.slug);
    });
  }
  return published;
}

export async function listVersions(contentId: string) {
  return db
    .select()
    .from(schema.contentVersions)
    .where(eq(schema.contentVersions.contentId, contentId))
    .orderBy(desc(schema.contentVersions.versionNo));
}
