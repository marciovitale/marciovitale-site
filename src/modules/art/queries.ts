import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import { listPublicFlipbooks, type PublicFlipbook } from "./flipbooks";
import { deriveAvailability, displayTitle, type Availability } from "./display";

export type PublicImage = { url: string; alt: string; width: number | null; height: number | null; role: string; caption: string | null };

export type PublicArtwork = {
  id: string;
  slug: string;
  inventoryCode: string;
  title: string;
  artist: string;
  creationDate: string | null;
  creationYear: number | null;
  medium: string | null;
  support: string | null;
  grammage: string | null;
  widthMm: number | null;
  heightMm: number | null;
  signature: string | null;
  narrativeShort: string | null;
  narrativeLong: string | null;
  techniqueTags: string[];
  colorTags: string[];
  images: PublicImage[];
  /** Audiodescrição gravada/gerada (MP3), quando aprovada. */
  audio: string | null;
  /** Só apreciação (totem), nunca à venda. */
  showcase: boolean;
  hotspots: { x: number; y: number; w: number; h: number; caption: string }[];
  collections: { slug: string; title: string; nucleus: string | null }[];
  availability: Availability;
  sku: { id: string; code: string; kind: string; priceMinor: number | null; currency: string } | null;
};

/** Papel do áudio da audiodescrição em artwork_media. */
export const AUDIO_ROLE = "audio_description";

/** Somente obras publicadas, públicas e com direitos liberados (garantido também por CHECK no banco). */
const publicWhere = and(eq(schema.artworks.isPublic, true), eq(schema.artworks.status, "published"), eq(schema.artworks.rightsStatus, "cleared"));

async function hydrate(rows: (typeof schema.artworks.$inferSelect)[]): Promise<PublicArtwork[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [media, hotspots, cols, skus] = await Promise.all([
    db
      .select({ artworkId: schema.artworkMedia.artworkId, role: schema.artworkMedia.role, caption: schema.artworkMedia.caption, alt: schema.artworkMedia.alt, position: schema.artworkMedia.position, url: schema.assets.url, assetAlt: schema.assets.alt, width: schema.assets.width, height: schema.assets.height })
      .from(schema.artworkMedia)
      .innerJoin(schema.assets, eq(schema.assets.id, schema.artworkMedia.assetId))
      // Nunca expor arquivo mestre: apenas derivadas públicas aprovadas com direitos liberados.
      .where(and(inArray(schema.artworkMedia.artworkId, ids), eq(schema.assets.visibility, "public"), eq(schema.assets.approved, true), eq(schema.assets.rightsStatus, "cleared")))
      .orderBy(asc(schema.artworkMedia.position)),
    db.select().from(schema.artworkHotspots).where(inArray(schema.artworkHotspots.artworkId, ids)).orderBy(asc(schema.artworkHotspots.position)),
    db
      .select({ artworkId: schema.collectionArtworks.artworkId, slug: schema.collections.slug, title: schema.collections.title, nucleus: schema.collectionArtworks.nucleus })
      .from(schema.collectionArtworks)
      .innerJoin(schema.collections, eq(schema.collections.id, schema.collectionArtworks.collectionId))
      .where(and(inArray(schema.collectionArtworks.artworkId, ids), eq(schema.collections.isPublic, true))),
    db
      .select({
        id: schema.skus.id,
        code: schema.skus.code,
        kind: schema.skus.kind,
        artworkId: schema.skus.artworkId,
        active: schema.skus.active,
        saleApproved: schema.skus.saleApproved,
        inquiryOnly: schema.skus.inquiryOnly,
        priceMinor: schema.skuPrices.amountMinor,
        currency: schema.skuPrices.currency,
        unitStates: sql<string[]>`coalesce((select array_agg(u.state::text) from inventory_units u where u.sku_id = ${schema.skus.id}), '{}')`,
      })
      .from(schema.skus)
      .leftJoin(schema.skuPrices, and(eq(schema.skuPrices.skuId, schema.skus.id), eq(schema.skuPrices.active, true), eq(schema.skuPrices.currency, "BRL")))
      .where(inArray(schema.skus.artworkId, ids)),
  ]);
  return rows.map((a) => {
    const sku = skus.find((s) => s.artworkId === a.id && s.active) ?? null;
    const availability = deriveAvailability({ sku, hasActivePrice: sku?.priceMinor != null, unitStates: sku?.unitStates ?? [] });
    const canShowPrice = availability === "available" || availability === "reserved";
    return {
      id: a.id,
      slug: a.slug,
      inventoryCode: a.inventoryCode,
      title: displayTitle(a),
      artist: a.artist,
      creationDate: a.creationDate,
      creationYear: a.creationYear,
      medium: a.medium,
      support: a.support,
      grammage: a.grammage,
      widthMm: a.widthMm,
      heightMm: a.heightMm,
      signature: a.signature,
      narrativeShort: a.narrativeShort,
      narrativeLong: a.narrativeLong,
      techniqueTags: a.techniqueTags,
      colorTags: a.colorTags,
      images: media
        .filter((m) => m.artworkId === a.id && m.url && m.role !== AUDIO_ROLE)
        .map((m) => ({ url: m.url!, alt: m.alt ?? m.assetAlt ?? displayTitle(a), width: m.width, height: m.height, role: m.role, caption: m.caption })),
      audio: media.find((m) => m.artworkId === a.id && m.role === AUDIO_ROLE && m.url)?.url ?? null,
      showcase: a.showcase,
      hotspots: hotspots.filter((h) => h.artworkId === a.id).map((h) => ({ x: Number(h.x), y: Number(h.y), w: Number(h.w), h: Number(h.h), caption: h.caption })),
      collections: cols.filter((c) => c.artworkId === a.id).map((c) => ({ slug: c.slug, title: c.title, nucleus: c.nucleus })),
      availability,
      sku: sku ? { id: sku.id, code: sku.code, kind: sku.kind, priceMinor: canShowPrice ? sku.priceMinor : null, currency: sku.currency ?? "BRL" } : null,
    };
  });
}

export type ArtworkFilter = { collection?: string; technique?: string; availability?: string; year?: number };

export async function listPublicArtworks(filter: ArtworkFilter = {}): Promise<PublicArtwork[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const conds = [publicWhere];
  if (filter.technique) conds.push(sql`${filter.technique} = any(${schema.artworks.techniqueTags})`);
  if (filter.year) conds.push(eq(schema.artworks.creationYear, filter.year));
  if (filter.collection) {
    conds.push(
      sql`exists (select 1 from collection_artworks ca join collections c on c.id = ca.collection_id where ca.artwork_id = ${schema.artworks.id} and c.slug = ${filter.collection} and c.is_public)`,
    );
  }
  const rows = await db.select().from(schema.artworks).where(and(...conds)).orderBy(asc(schema.artworks.inventoryCode)).limit(500);
  const all = await hydrate(rows);
  return filter.availability ? all.filter((a) => a.availability === filter.availability) : all;
}

/** Obras marcadas como destaque (galeria virtual, 1º pavimento), na ordem curatorial. */
export async function listFeaturedArtworks(limit = 16): Promise<PublicArtwork[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const rows = await db
    .select()
    .from(schema.artworks)
    .where(and(publicWhere, eq(schema.artworks.featured, true), eq(schema.artworks.showcase, false)))
    .orderBy(asc(schema.artworks.featuredPosition), asc(schema.artworks.inventoryCode))
    .limit(limit);
  return hydrate(rows);
}

/** Obras só de apreciação, para os totens de acrílico da galeria virtual. */
export async function listShowcaseArtworks(limit = 6): Promise<PublicArtwork[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const rows = await db
    .select()
    .from(schema.artworks)
    .where(and(publicWhere, eq(schema.artworks.showcase, true)))
    .orderBy(asc(schema.artworks.featuredPosition), asc(schema.artworks.inventoryCode))
    .limit(limit);
  return hydrate(rows);
}

export async function getPublicArtwork(slug: string): Promise<PublicArtwork | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art", `art:${slug}`);
  const rows = await db.select().from(schema.artworks).where(and(publicWhere, eq(schema.artworks.slug, slug))).limit(1);
  return (await hydrate(rows))[0] ?? null;
}

/** Slug atual de uma obra pública cujo endereço antigo foi trocado no CMS, ou null. */
export async function resolveArtworkRedirect(oldSlug: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art", `art:${oldSlug}`);
  const [row] = await db
    .select({ slug: schema.artworks.slug })
    .from(schema.slugRedirects)
    .innerJoin(schema.artworks, eq(schema.artworks.id, schema.slugRedirects.entityId))
    .where(and(eq(schema.slugRedirects.entityType, "artwork"), eq(schema.slugRedirects.oldSlug, oldSlug), publicWhere))
    .limit(1);
  return row && row.slug !== oldSlug ? row.slug : null;
}

/** Slug atual de uma coleção pública cujo endereço antigo foi trocado no CMS, ou null. */
export async function resolveCollectionRedirect(oldSlug: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art", `collection:${oldSlug}`);
  const [row] = await db
    .select({ slug: schema.collections.slug })
    .from(schema.slugRedirects)
    .innerJoin(schema.collections, eq(schema.collections.id, schema.slugRedirects.entityId))
    .where(and(eq(schema.slugRedirects.entityType, "collection"), eq(schema.slugRedirects.oldSlug, oldSlug), eq(schema.collections.isPublic, true)))
    .limit(1);
  return row && row.slug !== oldSlug ? row.slug : null;
}

export type PublicCollection = {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary: string | null;
  bodyMd: string;
  curatorialNote: string | null;
  coverUrl: string | null;
  artworks: (PublicArtwork & { nucleus: string | null; position: number })[];
  /** Só os flipbooks liberados no CMS. */
  flipbooks: PublicFlipbook[];
};

/** Sem capa escolhida no CMS, usa a imagem da primeira obra pública da coleção (pela ordem). */
const firstArtworkImage = sql<string | null>`(
  select s.url from collection_artworks ca
  join artworks a on a.id = ca.artwork_id and a.is_public and a.status = 'published' and a.rights_status = 'cleared'
  join artwork_media m on m.artwork_id = a.id and m.role = 'front'
  join assets s on s.id = m.asset_id and s.visibility = 'public' and s.approved and s.rights_status = 'cleared'
  where ca.collection_id = ${schema.collections.id}
  order by ca.position asc limit 1)`;

export async function listPublicCollections(): Promise<Omit<PublicCollection, "artworks" | "flipbooks">[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const rows = await db
    .select({ c: schema.collections, coverUrl: schema.assets.url, coverVis: schema.assets.visibility, fallbackCover: firstArtworkImage })
    .from(schema.collections)
    .leftJoin(schema.assets, eq(schema.assets.id, schema.collections.coverAssetId))
    .where(eq(schema.collections.isPublic, true))
    .orderBy(asc(schema.collections.sort));
  return rows.map((r) => ({ ...r.c, coverUrl: (r.coverVis === "public" ? r.coverUrl : null) ?? r.fallbackCover }));
}

export async function getPublicCollection(slug: string): Promise<PublicCollection | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art", `collection:${slug}`);
  const [row] = await db
    .select({ c: schema.collections, coverUrl: schema.assets.url, coverVis: schema.assets.visibility })
    .from(schema.collections)
    .leftJoin(schema.assets, eq(schema.assets.id, schema.collections.coverAssetId))
    .where(and(eq(schema.collections.slug, slug), eq(schema.collections.isPublic, true)));
  if (!row) return null;
  const links = await db
    .select({ artworkId: schema.collectionArtworks.artworkId, nucleus: schema.collectionArtworks.nucleus, position: schema.collectionArtworks.position })
    .from(schema.collectionArtworks)
    .where(eq(schema.collectionArtworks.collectionId, row.c.id));
  const arts = links.length
    ? await hydrate(await db.select().from(schema.artworks).where(and(publicWhere, inArray(schema.artworks.id, links.map((l) => l.artworkId)))))
    : [];
  const artworks = arts
    .map((a) => {
      const l = links.find((x) => x.artworkId === a.id)!;
      return { ...a, nucleus: l.nucleus, position: l.position };
    })
    .sort((a, b) => a.position - b.position);
  const first = artworks.find((a) => a.images.length > 0);
  const fallback = first ? (first.images.find((i) => i.role === "front") ?? first.images[0]).url : null;
  return { ...row.c, coverUrl: (row.coverVis === "public" ? row.coverUrl : null) ?? fallback, artworks, flipbooks: await listPublicFlipbooks(row.c.id) };
}

export async function getCertificate(code: string) {
  const [c] = await db
    .select({ code: schema.certificates.code, status: schema.certificates.status, version: schema.certificates.version, publicMetadata: schema.certificates.publicMetadata, issuedAt: schema.certificates.issuedAt })
    .from(schema.certificates)
    .where(eq(schema.certificates.code, code))
    .limit(1);
  return c ?? null;
}
