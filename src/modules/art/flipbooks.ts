import "server-only";
import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { displayTitle } from "./display";
import { flipbookInputSchema, renderPage, type FlipbookInput, type FlipbookPageSpec, type PageSource, type RenderedPage } from "./flipbook-pages";

export type PublicFlipbook = { id: string; title: string; pages: RenderedPage[] };

const assetLive = (s: { visibility: string; approved: boolean; rightsStatus: string }) => s.visibility === "public" && s.approved && s.rightsStatus === "cleared";

/** Obras com a imagem de frente (ou a primeira disponível). Sem `ids`, traz o acervo todo (seletor do CMS). */
export async function artworkSources(ids?: string[]): Promise<(PageSource & { code: string })[]> {
  if (ids?.length === 0) return [];
  const [arts, media] = await Promise.all([
    db.select().from(schema.artworks).where(ids ? inArray(schema.artworks.id, ids) : undefined).orderBy(asc(schema.artworks.inventoryCode)),
    db
      .select({ artworkId: schema.artworkMedia.artworkId, role: schema.artworkMedia.role, mediaAlt: schema.artworkMedia.alt, url: schema.assets.url, mime: schema.assets.mime, alt: schema.assets.alt, visibility: schema.assets.visibility, approved: schema.assets.approved, rightsStatus: schema.assets.rightsStatus })
      .from(schema.artworkMedia)
      .innerJoin(schema.assets, eq(schema.assets.id, schema.artworkMedia.assetId))
      // Arquivo mestre (privado) nunca sai daqui, nem na prévia.
      .where(and(eq(schema.assets.visibility, "public"), isNotNull(schema.assets.url), ids ? inArray(schema.artworkMedia.artworkId, ids) : undefined))
      .orderBy(asc(schema.artworkMedia.position)),
  ]);
  const byArt = new Map<string, typeof media>();
  for (const m of media) if (m.mime.startsWith("image/")) byArt.set(m.artworkId, [...(byArt.get(m.artworkId) ?? []), m]);
  return arts.map((a) => {
    const all = byArt.get(a.id) ?? [];
    // Mesma escolha do site: entre as imagens aprovadas, a de frente. Sem aprovadas, mostra a pendente só na prévia.
    const approved = all.filter(assetLive);
    const pool = approved.length ? approved : all;
    const img = pool.find((m) => m.role === "front") ?? pool[0];
    const title = displayTitle(a);
    return {
      id: a.id,
      code: a.inventoryCode,
      title,
      url: img?.url ?? null,
      alt: img?.mediaAlt ?? img?.alt ?? title,
      live: approved.length > 0 && a.isPublic && a.status === "published" && a.rightsStatus === "cleared",
    };
  });
}

/** Imagens da Mídia. Sem `ids`, só as que não são imagem de obra (essas entram pela obra). */
export async function imageSources(ids?: string[]): Promise<PageSource[]> {
  if (ids?.length === 0) return [];
  const [rows, linked] = await Promise.all([
    db.select().from(schema.assets).where(and(eq(schema.assets.visibility, "public"), isNotNull(schema.assets.url), ids ? inArray(schema.assets.id, ids) : undefined)).orderBy(asc(schema.assets.originalFilename)),
    ids ? [] : db.selectDistinct({ id: schema.artworkMedia.assetId }).from(schema.artworkMedia),
  ]);
  const skip = new Set(linked.map((l) => l.id));
  return rows
    .filter((s) => s.mime.startsWith("image/") && !skip.has(s.id))
    .map((s) => ({ id: s.id, title: s.originalFilename, url: s.url, alt: s.alt ?? s.originalFilename, live: assetLive(s) }));
}

/** Páginas que o público pode ver: obra publicada e imagem aprovada, ambas com direitos liberados. */
async function livePages(books: FlipbookPageSpec[][]): Promise<RenderedPage[][]> {
  const all = books.flat();
  const [arts, images] = await Promise.all([
    artworkSources([...new Set(all.flatMap((p) => (p.kind === "artwork" ? [p.artworkId] : [])))]),
    imageSources([...new Set(all.flatMap((p) => (p.kind === "image" ? [p.assetId] : [])))]),
  ]);
  const sources = new Map<string, PageSource>([...arts, ...images].filter((s) => s.live).map((s) => [s.id, s]));
  return books.map((pages) => pages.flatMap((p) => renderPage(p, sources) ?? []));
}

/** Flipbooks liberados de uma coleção. A coleção em si precisa ser pública (verificado por quem chama). */
export async function listPublicFlipbooks(collectionId: string): Promise<PublicFlipbook[]> {
  const rows = await db
    .select({ id: schema.flipbooks.id, published: schema.flipbooks.published })
    .from(schema.flipbooks)
    .where(and(eq(schema.flipbooks.collectionId, collectionId), isNotNull(schema.flipbooks.published)))
    .orderBy(asc(schema.flipbooks.sort), asc(schema.flipbooks.createdAt));
  const pages = await livePages(rows.map((r) => r.published!.pages));
  return rows
    .map((r, i) => ({ id: r.id, title: r.published!.title, pages: pages[i] }))
    .filter((f) => f.pages.some((p) => p.url));
}

export async function createFlipbook(input: { collectionId: string; title: string; withArtworks: boolean }) {
  const links = input.withArtworks
    ? await db
        .select({ id: schema.collectionArtworks.artworkId })
        .from(schema.collectionArtworks)
        .innerJoin(schema.artworks, eq(schema.artworks.id, schema.collectionArtworks.artworkId))
        .where(eq(schema.collectionArtworks.collectionId, input.collectionId))
        .orderBy(asc(schema.collectionArtworks.position), asc(schema.artworks.inventoryCode))
    : [];
  const { title, pages } = flipbookInputSchema.parse({ title: input.title, sort: 0, pages: links.map((l) => ({ kind: "artwork", artworkId: l.id, caption: null, hideCaption: false })) });
  const [f] = await db.insert(schema.flipbooks).values({ collectionId: input.collectionId, title, draftPages: pages }).returning();
  return f;
}

/** Salva a montagem. Não muda o que está no site. */
export async function saveFlipbookDraft(id: string, input: FlipbookInput) {
  const v = flipbookInputSchema.parse(input);
  const [f] = await db.update(schema.flipbooks).set({ title: v.title, sort: v.sort, draftPages: v.pages, updatedAt: new Date() }).where(eq(schema.flipbooks.id, id)).returning();
  if (!f) throw new Error("Flipbook não encontrado.");
  return f;
}

/** Libera no site a montagem salva. */
export async function publishFlipbook(id: string) {
  return db.transaction(async (tx) => {
    const [f] = await tx.select().from(schema.flipbooks).where(eq(schema.flipbooks.id, id)).for("update");
    if (!f) throw new Error("Flipbook não encontrado.");
    const [pages] = await livePages([f.draftPages]);
    if (!pages.some((p) => p.url)) throw new Error("Nada para mostrar: inclua ao menos uma obra publicada ou imagem aprovada antes de liberar.");
    const [r] = await tx.update(schema.flipbooks).set({ published: { title: f.title, pages: f.draftPages }, publishedAt: new Date() }).where(eq(schema.flipbooks.id, id)).returning();
    return r;
  });
}

/** Retira do site. A montagem continua no CMS. */
export async function unpublishFlipbook(id: string) {
  const [f] = await db.update(schema.flipbooks).set({ published: null, publishedAt: null }).where(eq(schema.flipbooks.id, id)).returning();
  if (!f) throw new Error("Flipbook não encontrado.");
  return f;
}

/** Só exclui flipbook que não está no site. */
export async function deleteFlipbook(id: string) {
  const [f] = await db.select({ published: schema.flipbooks.published }).from(schema.flipbooks).where(eq(schema.flipbooks.id, id));
  if (f?.published) throw new Error("Retire o flipbook do site antes de excluir.");
  await db.delete(schema.flipbooks).where(eq(schema.flipbooks.id, id));
}

/** A montagem salva difere da que está no site? (jsonb normaliza a ordem das chaves, então a comparação é estável.) */
export function hasPendingChanges(f: { title: string; draftPages: FlipbookPageSpec[]; published: { title: string; pages: FlipbookPageSpec[] } | null }): boolean {
  return f.published !== null && (f.title !== f.published.title || JSON.stringify(f.draftPages) !== JSON.stringify(f.published.pages));
}
