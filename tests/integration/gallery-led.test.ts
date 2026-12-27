import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {}, revalidateTag: () => {}, updateTag: () => {} }));
const { listLedWorks, roomSlice } = await import("@/modules/visita/floors");

const tag = `led-${Date.now()}`;
const ids: { art: string[]; asset: string[]; col: string[] } = { art: [], asset: [], col: [] };

async function collection(slug: string, isPublic: boolean) {
  const [c] = await db.insert(schema.collections).values({ code: slug, slug, title: slug, isPublic }).returning();
  ids.col.push(c.id);
  return c.id;
}
async function work(col: string, n: string, o: { live?: boolean; approved?: boolean; curatorialApproved?: boolean } = {}) {
  const live = o.live ?? true;
  const [a] = await db
    .insert(schema.artworks)
    .values({ slug: `${tag}-${n}`, inventoryCode: `${tag}-${n}`, curatorialTitle: `Curatorial ${n}`, curatorialTitleApprovedAt: o.curatorialApproved ? new Date() : null, provisionalTitle: `Provisório ${n}`, isPublic: live, status: live ? "published" : "draft", rightsStatus: "cleared" })
    .returning();
  const [s] = await db
    .insert(schema.assets)
    .values({ storageKey: `${tag}/${n}`, url: `https://x.public.blob.vercel-storage.com/${tag}/${n}.webp`, visibility: "public", checksumSha256: `${tag}-${n}`, originalFilename: `${n}.webp`, mime: "image/webp", bytes: 1, rightsStatus: "cleared", approved: o.approved ?? true })
    .returning();
  await db.insert(schema.artworkMedia).values({ artworkId: a.id, assetId: s.id, role: "front" });
  await db.insert(schema.collectionArtworks).values({ collectionId: col, artworkId: a.id, position: ids.art.length });
  ids.art.push(a.id);
  ids.asset.push(s.id);
}

afterAll(async () => {
  for (const id of ids.art) {
    await db.delete(schema.artworkMedia).where(eq(schema.artworkMedia.artworkId, id));
    await db.delete(schema.collectionArtworks).where(eq(schema.collectionArtworks.artworkId, id));
    await db.delete(schema.artworks).where(eq(schema.artworks.id, id));
  }
  for (const id of ids.asset) await db.delete(schema.assets).where(eq(schema.assets.id, id));
  for (const id of ids.col) await db.delete(schema.collections).where(eq(schema.collections.id, id));
});

describe("painel de LED da galeria", () => {
  it("mostra só o que está público e nunca um título curatorial sem aprovação", async () => {
    const open = await collection(`${tag}-aberta`, true);
    const closed = await collection(`${tag}-rascunho`, false);
    await work(open, "a", { curatorialApproved: true });
    await work(open, "b");
    await work(open, "rascunho", { live: false });
    await work(open, "sem-aprovacao", { approved: false });
    await work(closed, "fechada");
    expect((await listLedWorks(`${tag}-aberta`)).map((w) => w.title)).toEqual(["Curatorial a", "Provisório b"]);
    expect(await listLedWorks(`${tag}-rascunho`)).toEqual([]);
    const all = (await listLedWorks("todas")).filter((w) => w.collection.startsWith(tag));
    expect(all).toHaveLength(2);
  });

  it("divide a coleção em salas equilibradas de até 12 obras, sem perder nem repetir nenhuma", () => {
    for (const total of [0, 1, 12, 13, 73, 169]) {
      const { rooms } = roomSlice(total, 1);
      let next = 0;
      for (let r = 1; r <= rooms; r++) {
        const s = roomSlice(total, r);
        expect(s.from).toBe(next);
        expect(s.to - s.from).toBeLessThanOrEqual(12);
        next = s.to;
      }
      expect(next).toBe(total);
    }
    expect(roomSlice(73, 7).to - roomSlice(73, 7).from).toBeGreaterThan(9);
  });
});
