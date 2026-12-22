import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createFlipbook, deleteFlipbook, hasPendingChanges, listPublicFlipbooks, publishFlipbook, saveFlipbookDraft, unpublishFlipbook } from "@/modules/art/flipbooks";
import type { FlipbookPageSpec } from "@/modules/art/flipbook-pages";
import { resetDb } from "../fixtures/db";

let n = 0;
async function makeAsset(approved = true) {
  n++;
  const [s] = await db.insert(schema.assets).values({ storageKey: `t/${n}`, url: `/t/${n}.webp`, visibility: "public", checksumSha256: String(n), originalFilename: `${n}.webp`, mime: "image/webp", bytes: 1, approved, rightsStatus: "cleared" }).returning();
  return s;
}
async function makeWork(collectionId: string, title: string, position: number, isPublic = true) {
  const asset = await makeAsset();
  const [a] = await db.insert(schema.artworks).values({ inventoryCode: `T-${n}`, slug: `t-${n}`, provisionalTitle: title, status: isPublic ? "published" : "draft", rightsStatus: "cleared", isPublic }).returning();
  await db.insert(schema.artworkMedia).values({ artworkId: a.id, assetId: asset.id });
  await db.insert(schema.collectionArtworks).values({ collectionId, artworkId: a.id, position });
  return a;
}
const makeCollection = async (code: string) => (await db.insert(schema.collections).values({ code, slug: code.toLowerCase(), title: `Coleção ${code}`, isPublic: true }).returning())[0];
const captions = async (collectionId: string) => (await listPublicFlipbooks(collectionId)).map((f) => f.pages.map((p) => p.caption));
const work = (artworkId: string, extra: Partial<Extract<FlipbookPageSpec, { kind: "artwork" }>> = {}): FlipbookPageSpec => ({ kind: "artwork", artworkId, caption: null, hideCaption: false, ...extra });

describe("flipbooks: curadoria e liberação", () => {
  beforeEach(resetDb);

  it("só aparece quando liberado, e salvar não muda o que está no ar", async () => {
    const c = await makeCollection("T-A");
    const b = await makeWork(c.id, "B", 2);
    const a = await makeWork(c.id, "A", 1);
    const f = await createFlipbook({ collectionId: c.id, title: "Livro", withArtworks: true });
    expect(await captions(c.id)).toEqual([]);

    expect(hasPendingChanges(await publishFlipbook(f.id))).toBe(false);
    expect(await captions(c.id)).toEqual([["A", "B"]]);

    const saved = await saveFlipbookDraft(f.id, { title: "Livro", sort: 0, pages: [work(b.id, { caption: "Outra" }), work(a.id, { hideCaption: true })] });
    expect(hasPendingChanges(saved)).toBe(true);
    expect(await captions(c.id)).toEqual([["A", "B"]]);

    await publishFlipbook(f.id);
    expect(await captions(c.id)).toEqual([["Outra", null]]);

    await expect(deleteFlipbook(f.id)).rejects.toThrow(/Retire/);
    const off = await unpublishFlipbook(f.id);
    expect(off.draftPages).toHaveLength(2);
    expect(await captions(c.id)).toEqual([]);
    await deleteFlipbook(f.id);
    expect(await db.select().from(schema.flipbooks)).toHaveLength(0);
  });

  it("liberar não expõe obra em rascunho nem imagem não aprovada", async () => {
    const c = await makeCollection("T-B");
    const pub = await makeWork(c.id, "Pública", 1);
    const draft = await makeWork(c.id, "Rascunho", 2, false);
    const pending = await makeAsset(false);
    const f = await createFlipbook({ collectionId: c.id, title: "Livro", withArtworks: false });
    await saveFlipbookDraft(f.id, { title: "Livro", sort: 0, pages: [work(draft.id), { kind: "image", assetId: pending.id, caption: null }, { kind: "text", title: "Abertura", body: "" }] });
    await expect(publishFlipbook(f.id)).rejects.toThrow(/Nada para mostrar/);

    await saveFlipbookDraft(f.id, { title: "Livro", sort: 0, pages: [{ kind: "text", title: "Abertura", body: "" }, work(draft.id), { kind: "image", assetId: pending.id, caption: null }, work(pub.id)] });
    await publishFlipbook(f.id);
    const [book] = await listPublicFlipbooks(c.id);
    expect(book.pages.map((p) => p.text?.title ?? p.caption)).toEqual(["Abertura", "Pública"]);

    // Obra retirada do ar some do flipbook já liberado.
    await db.update(schema.artworks).set({ isPublic: false }).where(eq(schema.artworks.id, pub.id));
    expect(await listPublicFlipbooks(c.id)).toEqual([]);
  });

  it("migração mantém no ar só o da Geometria Caótica, na mesma ordem", async () => {
    const gc = await makeCollection("MV-GC");
    const other = await makeCollection("MV-AA");
    await makeCollection("MV-VAZIA");
    await makeWork(gc.id, "Segunda", 2);
    await makeWork(gc.id, "Primeira", 1);
    await makeWork(other.id, "Outra", 1);
    const statements = readFileSync("drizzle/migrations/0006_flipbooks.sql", "utf8").split("--> statement-breakpoint").slice(-2);
    for (const s of statements) await db.execute(sql.raw(s));
    expect(await captions(gc.id)).toEqual([["Primeira", "Segunda"]]);
    expect(await captions(other.id)).toEqual([]);
    expect(await db.select().from(schema.flipbooks)).toHaveLength(2);
    // O SQL grava as páginas no mesmo formato que o editor espera.
    const [f] = await db.select().from(schema.flipbooks).where(eq(schema.flipbooks.collectionId, gc.id));
    expect(hasPendingChanges(f)).toBe(false);
    expect((await saveFlipbookDraft(f.id, { title: f.title, sort: 0, pages: f.draftPages })).draftPages).toEqual(f.draftPages);
  });
});
