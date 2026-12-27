import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createContent, publishNow, saveDraft, transition } from "@/modules/content/service";
import { getPublished, listPublished } from "@/modules/content/queries";
import { freeMuralSlug } from "@/modules/mural/cms";
import { listMural } from "@/modules/mural/queries";
import { search } from "@/modules/search/service";
import { resetDb } from "../fixtures/db";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const song = (over: object = {}) => ({ type: "song" as const, vertical: "musica-composicao", slug: "teste", title: "Teste", bodyMd: "verso de teste", ...over });

describe("mural", () => {
  beforeEach(resetDb);

  it("publica em um passo, com auditoria de cada etapa, e indexa em /mural", async () => {
    const c = await createContent(song(), null);
    expect(await listMural()).toEqual([]);
    await publishNow(c.id, null);
    expect((await listMural()).map((i) => i.slug)).toEqual(["teste"]);
    const actions = (await db.select().from(schema.auditLogs).where(eq(schema.auditLogs.entityId, c.id))).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["content.in_review", "content.approved", "content.published"]));
    expect((await search("teste"))[0].url).toBe("/mural/teste");
  });

  it("texto no ar continua no site enquanto há rascunho novo; arquivar tira", async () => {
    const c = await createContent(song(), null);
    await publishNow(c.id, null);
    await saveDraft(c.id, { title: "Teste 2", bodyMd: "novo" }, null);
    expect((await listMural())[0].title).toBe("Teste");
    expect(await listPublished({ type: "song" })).toHaveLength(1);
    await publishNow(c.id, null);
    expect((await listMural())[0].title).toBe("Teste 2");
    await transition(c.id, "archived", null);
    expect(await listMural()).toEqual([]);
  });

  it("endereço é único entre canção, letra e poesia, e não colide com o álbum de mesmo nome", async () => {
    const album = await createContent({ type: "music", vertical: "musica-composicao", slug: "teste", title: "Álbum", bodyMd: "" }, null);
    await publishNow(album.id, null);
    const s = await createContent(song({ meta: { album: "teste", pinned: true } }), null);
    await publishNow(s.id, null);
    await expect(createContent({ ...song(), type: "poem", vertical: "pensamentos-poesias" }, null)).rejects.toThrow(/endereço/);
    expect(await freeMuralSlug("Téste")).toBe("teste-2");
    expect((await getPublished("musica-composicao", "teste"))?.type).toBe("music");
    expect((await listMural())[0].album?.title).toBe("Álbum");
  });

  it("fixados vêm primeiro", async () => {
    const a = await createContent(song({ slug: "a", meta: { pinned: true } }), null);
    const b = await createContent(song({ slug: "b" }), null);
    await publishNow(a.id, null);
    await publishNow(b.id, null);
    expect((await listMural()).map((i) => i.slug)).toEqual(["a", "b"]);
  });
});
