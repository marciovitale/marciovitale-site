/**
 * Importa catálogos já revisados em content-import/<coleção>/ (catalog.json + imagens de exibição).
 * Roda no vercel-build depois do seed e é idempotente por import_source.
 *
 * Regras (05 §3–4):
 * - Tudo entra como RASCUNHO, não público, direitos "pending". Nada recebe preço, SKU ou certificado.
 * - Técnica, data, suporte e dimensões ficam vazios: o material de origem não os informa.
 * - Títulos curatoriais (adotados pelo autor) ficam em curatorial_title; os demais, "Registro NN" provisório.
 * - A descrição do flipbook é leitura curatorial, registrada como tal em artwork_facts.
 * - A imagem de exibição vai para o Blob, mas o asset nasce approved=false: não aparece no site
 *   até ser aprovado na Mídia e a obra ser publicada.
 *
 * Uso: pnpm import:catalog
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";

type CatalogRecord = {
  id: number;
  title: string;
  section: string;
  description: string;
  family: string;
  featured: boolean;
  w: number;
  h: number;
};
type Catalog = { source: string; collection: string; note: string; records: CatalogRecord[] };

const ROOT = resolve(process.cwd(), "content-import");
const COMPLEMENTARY = "Acervo complementar";

const pad = (n: number) => String(n).padStart(2, "0");
const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** "II · Anatomia das conexões" → "Anatomia das conexões" */
const nucleusOf = (section: string) => (section === COMPLEMENTARY ? COMPLEMENTARY : section.replace(/^[IVX]+\s*·\s*/, ""));

async function storeImage(key: string, buf: Buffer): Promise<{ url: string; storageKey: string }> {
  const token = config().BLOB_READ_WRITE_TOKEN;
  if (!token) {
    // Sem Blob (ambiente local): a imagem fica referenciada pelo caminho do repositório, sem URL pública.
    return { url: "", storageKey: `repo/${key}` };
  }
  const blob = await put(key, buf, { access: "public", contentType: "image/webp", token, addRandomSuffix: false, allowOverwrite: true });
  return { url: blob.url, storageKey: blob.pathname };
}

async function importCatalog(dir: string) {
  const catalog = JSON.parse(readFileSync(join(dir, "catalog.json"), "utf8")) as Catalog;
  const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, catalog.collection));
  let created = 0;
  let skipped = 0;

  for (const r of catalog.records) {
    const importSource = `${catalog.source}#p${pad(r.id)}`;
    const [existing] = await db.select({ id: schema.artworks.id }).from(schema.artworks).where(eq(schema.artworks.importSource, importSource));
    if (existing) {
      skipped++;
      continue;
    }

    const file = join(dir, `${pad(r.id)}.webp`);
    const buf = readFileSync(file);
    const checksum = createHash("sha256").update(buf).digest("hex");
    const isTitled = r.section !== COMPLEMENTARY;
    const nucleus = nucleusOf(r.section);
    const { url, storageKey } = await storeImage(`art/${catalog.collection}/${checksum.slice(0, 16)}.webp`, buf);

    await db.transaction(async (tx) => {
      const [asset] = await tx
        .insert(schema.assets)
        .values({
          storageKey,
          url: url || null,
          visibility: url ? "public" : "private",
          checksumSha256: checksum,
          originalFilename: `${pad(r.id)}.webp`,
          mime: "image/webp",
          width: r.w,
          height: r.h,
          bytes: buf.length,
          alt: isTitled ? `${r.title}, de Marcio Vitale` : null,
          credit: "Marcio Vitale",
          source: catalog.source,
          sourceLocator: importSource,
          rightsStatus: "pending",
          approved: false,
        })
        .onConflictDoNothing()
        .returning();
      const assetId =
        asset?.id ??
        (await tx.select({ id: schema.assets.id }).from(schema.assets).where(and(eq(schema.assets.checksumSha256, checksum), eq(schema.assets.sourceLocator, importSource))))[0]?.id;
      if (!assetId) throw new Error(`asset não criado para ${importSource}`);

      const [art] = await tx
        .insert(schema.artworks)
        .values({
          inventoryCode: `MV-GC-P${pad(r.id)}`,
          slug: isTitled ? slugify(r.title) : `geometria-caotica-registro-${pad(r.id)}`,
          curatorialTitle: isTitled ? r.title : null,
          // 05 §3: títulos curatoriais foram adotados pelo autor na conversa.
          curatorialTitleApprovedAt: isTitled ? new Date() : null,
          provisionalTitle: isTitled ? null : r.title,
          status: "draft",
          isPublic: false,
          rightsStatus: "pending",
          narrativeShort: r.description || null,
          importSource,
        })
        .returning({ id: schema.artworks.id });

      await tx.insert(schema.artworkMedia).values({ artworkId: art.id, assetId, role: "front" });
      await tx.insert(schema.artworkFacts).values([
        { artworkId: art.id, field: "leitura_curatorial", value: "Descrição do flipbook: leitura curatorial, não intenção declarada do artista.", source: importSource, evidenceStatus: "documented" },
        { artworkId: art.id, field: "familia_visual", value: r.family, source: importSource, evidenceStatus: "documented" },
        { artworkId: art.id, field: "tecnica_data_dimensoes", value: null, source: importSource, evidenceStatus: "pending" },
      ]);
      if (collection) {
        await tx
          .insert(schema.collectionArtworks)
          .values({ collectionId: collection.id, artworkId: art.id, nucleus, position: r.id })
          .onConflictDoNothing();
      }
    });
    created++;
  }
  console.log(`import:catalog ${catalog.collection}: ${created} obras novas em rascunho, ${skipped} já existentes.`);
}

async function main() {
  if (!existsSync(ROOT)) return;
  for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
    const dir = join(ROOT, entry.name);
    if (entry.isDirectory() && existsSync(join(dir, "catalog.json"))) await importCatalog(dir);
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
