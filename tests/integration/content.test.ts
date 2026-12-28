import { beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createContent, publishDueScheduled, restoreVersion, saveDraft, transition } from "@/modules/content/service";
import { importBook } from "@/modules/content/import-book";
import { search } from "@/modules/search/service";
import { confirmSubscription, subscribe, unsubscribe } from "@/modules/audience/service";
import { hashToken } from "@/lib/crypto";
import { resetDb } from "../fixtures/db";

async function publishedTitle(contentId: string) {
  const r = await db
    .select({ title: schema.contentVersions.title })
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.publishedVersionId))
    .where(eq(schema.contents.id, contentId));
  return r[0]?.title ?? null;
}

describe("conteúdo: workflow editorial", () => {
  beforeEach(resetDb);

  it("editar texto publicado não muda o público até nova publicação", async () => {
    const c = await createContent({ type: "poem", vertical: "pensamentos-poesias", slug: "mar-de-dentro", title: "Mar de dentro", bodyMd: "verso" }, null);
    await expect(transition(c.id, "published", null)).rejects.toThrow(/transição inválida/);
    await transition(c.id, "in_review", null);
    await transition(c.id, "approved", null);
    await transition(c.id, "published", null);
    expect(await publishedTitle(c.id)).toBe("Mar de dentro");
    await saveDraft(c.id, { title: "Mar de dentro (rev)", bodyMd: "verso novo" }, null);
    expect(await publishedTitle(c.id)).toBe("Mar de dentro");
    expect((await search("mar")).map((h) => h.title)).toContain("Mar de dentro");
  });

  it("versão publicada é imutável no banco e restauração cria nova versão", async () => {
    const c = await createContent({ type: "article", vertical: "gestao-lideranca", slug: "times", title: "Times", bodyMd: "a" }, null);
    await transition(c.id, "in_review", null);
    await transition(c.id, "approved", null);
    await transition(c.id, "published", null);
    const [v1] = await db.select().from(schema.contentVersions).where(eq(schema.contentVersions.contentId, c.id));
    await expect(db.update(schema.contentVersions).set({ title: "hack" }).where(eq(schema.contentVersions.id, v1.id))).rejects.toThrow();
    await saveDraft(c.id, { title: "Times 2", bodyMd: "b" }, null);
    const restored = await restoreVersion(c.id, v1.id, null);
    expect(restored.versionNo).toBe(3);
    expect(restored.title).toBe("Times");
  });

  it("agendado publica só após o horário e reexecução não duplica", async () => {
    const c = await createContent({ type: "thought", vertical: "pensamentos-poesias", slug: "agenda", title: "Agenda", bodyMd: "x" }, null);
    await transition(c.id, "in_review", null);
    await transition(c.id, "approved", null);
    const at = new Date(Date.now() + 60_000);
    await transition(c.id, "scheduled", null, { scheduleAt: at });
    expect(await publishDueScheduled(new Date())).toEqual([]);
    expect(await publishDueScheduled(new Date(at.getTime() + 1000))).toEqual(["agenda"]);
    expect(await publishDueScheduled(new Date(at.getTime() + 2000))).toEqual([]);
    const audits = await db.select().from(schema.auditLogs).where(sql`${schema.auditLogs.action} = 'content.published'`);
    expect(audits).toHaveLength(1);
  });

  it("arquivar remove da busca", async () => {
    const c = await createContent({ type: "article", vertical: "autor-escritor", slug: "orqestra", title: "ORQESTRA", bodyMd: "projeto" }, null);
    await transition(c.id, "in_review", null);
    await transition(c.id, "approved", null);
    await transition(c.id, "published", null);
    expect(await search("orqestra")).toHaveLength(1);
    await transition(c.id, "archived", null);
    expect(await search("orqestra")).toHaveLength(0);
  });

  it("rascunho nunca aparece na busca", async () => {
    await createContent({ type: "article", vertical: "autor-escritor", slug: "secreto", title: "Secreto", bodyMd: "draft" }, null);
    expect(await search("secreto")).toHaveLength(0);
  });
});

describe("livros: importação", () => {
  beforeEach(resetDb);

  it("publica uma vez e respeita o que o autor fizer depois no CMS", async () => {
    const book = { slug: "livro-teste", title: "Livro teste", bodyMd: "texto" };
    expect(await importBook(book)).toBe(true);
    const [c] = await db.select().from(schema.contents);
    expect(await publishedTitle(c.id)).toBe("Livro teste");
    await transition(c.id, "archived", null);
    expect(await importBook(book)).toBe(false);
    const all = await db.select().from(schema.contents);
    expect(all.map((x) => x.status)).toEqual(["archived"]);
    expect(await db.select().from(schema.skus)).toHaveLength(0);
  });
});

describe("newsletter: double opt-in e revogação", () => {
  beforeEach(resetDb);

  it("pendente → confirmado → descadastrado, com prova de consentimento", async () => {
    await subscribe("Leitor@Example.test", ["poesia", "invalido"]);
    const [s] = await db.select().from(schema.subscribers);
    expect(s.status).toBe("pending");
    expect(s.topics).toEqual(["poesia"]);
    const [job] = await db.select().from(schema.outbox).where(eq(schema.outbox.topic, "email.newsletter_confirm"));
    const token = (job.payload as { confirmToken: string }).confirmToken;
    expect(hashToken(token)).toBe(s.confirmTokenHash);
    await confirmSubscription(token);
    expect((await confirmSubscription(token))).toBeNull(); // token de uso único
    const [welcome] = await db.select().from(schema.outbox).where(eq(schema.outbox.topic, "email.newsletter_welcome"));
    expect(await unsubscribe((welcome.payload as { unsubscribeToken: string }).unsubscribeToken)).toBe(true);
    const [after] = await db.select().from(schema.subscribers);
    expect(after.status).toBe("unsubscribed");
    const consents = await db.select().from(schema.consents);
    expect(consents.map((c) => c.granted)).toEqual([true, false]);
  });
});
