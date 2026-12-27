/**
 * Importa catálogos já revisados em content-import/<coleção>/ (catalog.json + imagens de exibição).
 * Roda no vercel-build depois do seed e é idempotente por import_source.
 *
 * Regras (05 §3–4):
 * - Tudo entra como RASCUNHO, não público, direitos "pending". Nada recebe preço, SKU ou certificado.
 * - Técnica, data, suporte e dimensões ficam vazios: o material de origem não os informa.
 * - Geometria Caótica: títulos curatoriais (adotados pelo autor) ficam em curatorial_title; os demais, "Registro NN" provisório.
 * - Catálogos com codePrefix (PDFs de 2026-12-22): o texto escrito na obra vira designação provisória; sem texto,
 *   "Sem título (código)". O ano lido na assinatura fica em artwork_facts, sem preencher a data da obra.
 *   newCollection cria a coleção, não pública, se ela ainda não existir.
 * - A descrição do flipbook é leitura curatorial, registrada como tal em artwork_facts.
 * - A imagem de exibição vai para o Blob, mas o asset nasce approved=false: não aparece no site
 *   até ser aprovado na Mídia e a obra ser publicada.
 *
 * Uso: pnpm import:catalog
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { displayTitle } from "@/modules/art/display";

type CatalogRecord = {
  id: number;
  title: string;
  section: string;
  description: string;
  family: string;
  featured: boolean;
  w: number;
  h: number;
  /** Ano lido na assinatura da imagem; não é data confirmada. */
  signatureYear?: number | null;
  /** Ponto que o autor precisa conferir antes de publicar (direitos de terceiros, tema pessoal, variação). */
  review?: string;
  /** Título proposto para obra sem texto; entra como designação provisória. */
  proposedTitle?: string;
  /** Leitura curatorial, publicada como texto da obra. */
  reading?: string;
  /** Técnica deduzida das imagens, a confirmar pelo autor. */
  medium?: string;
  /** Cores predominantes, calculadas da imagem. */
  colors?: string[];
  /** Nome que o autor deu ao arquivo, quando não é o genérico do aplicativo. */
  fileTitle?: string;
  /** Endereço do arquivo recebido. */
  sourceFile?: string;
  /** Dimensões do arquivo recebido, quando a imagem de exibição foi reduzida. */
  receivedSize?: string;
  /** Filtros de técnica da galeria; sem isso, a obra é tratada como desenho de iPad. */
  techniques?: string[];
  /** Assinatura como está na obra, quando foge do padrão "byVitale<ano>". */
  signature?: string;
};
type CollectionTexts = { bodyMd: string; curatorialNote: string };
type NewCollection = { title: string; summary: string; bodyMd: string; curatorialNote: string; sort: number };
export type Catalog = { source: string; collection: string; note: string; codePrefix?: string; newCollection?: NewCollection; collectionText?: CollectionTexts & { replaces: CollectionTexts }; /** De onde vem a técnica; sem isso, é dedução das imagens. */ mediumBasis?: string; /** Suporte das obras; sem isso, "Arquivo digital". */ support?: string; /** Data do preenchimento das fichas. */ filledOn?: string; records: CatalogRecord[] };

const ROOT = resolve(process.cwd(), "content-import");
const COMPLEMENTARY = "Acervo complementar";

/** Obras gravadas ao mesmo tempo; abaixo do limite padrão do pool (DB_POOL_MAX=5). */
const CONCURRENCY = 4;

const padder = (records: CatalogRecord[]) => {
  const width = Math.max(2, ...records.map((r) => String(r.id).length));
  return (n: number) => String(n).padStart(width, "0");
};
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

type Naming = Pick<typeof schema.artworks.$inferInsert, "inventoryCode" | "slug" | "curatorialTitle" | "curatorialTitleApprovedAt" | "provisionalTitle">;

function namingFor(catalog: Catalog, r: CatalogRecord, page: string): Naming {
  if (catalog.codePrefix) {
    const inventoryCode = `${catalog.codePrefix}-P${page}`;
    return {
      inventoryCode,
      slug: `${catalog.collection}-registro-${page}`,
      curatorialTitle: null,
      curatorialTitleApprovedAt: null,
      provisionalTitle: r.title || `Sem título (${inventoryCode})`,
    };
  }
  const isTitled = r.section !== COMPLEMENTARY;
  return {
    inventoryCode: `MV-GC-P${page}`,
    slug: isTitled ? slugify(r.title) : `geometria-caotica-registro-${page}`,
    curatorialTitle: isTitled ? r.title : null,
    // 05 §3: títulos curatoriais foram adotados pelo autor na conversa.
    curatorialTitleApprovedAt: isTitled ? new Date() : null,
    provisionalTitle: isTitled ? null : r.title,
  };
}

type FactInput = { field: string; value: string | null; evidenceStatus: "documented" | "pending" };

function factsFor(catalog: Catalog, r: CatalogRecord): FactInput[] {
  if (!catalog.codePrefix) {
    return [
      { field: "leitura_curatorial", value: "Descrição do flipbook: leitura curatorial, não intenção declarada do artista.", evidenceStatus: "documented" },
      { field: "familia_visual", value: r.family, evidenceStatus: "documented" },
      { field: "tecnica_data_dimensoes", value: null, evidenceStatus: "pending" },
    ];
  }
  const facts: FactInput[] = [
    { field: "leitura_curatorial", value: "Descrição visual proposta na importação: não é intenção declarada do artista.", evidenceStatus: "pending" },
    { field: "familia_visual", value: r.family, evidenceStatus: "pending" },
    { field: "tecnica_data_dimensoes", value: null, evidenceStatus: "pending" },
  ];
  if (r.title) facts.push({ field: "texto_na_obra", value: r.title, evidenceStatus: "documented" });
  if (r.signatureYear) facts.push({ field: "ano_na_assinatura", value: String(r.signatureYear), evidenceStatus: "documented" });
  if (r.fileTitle) facts.push({ field: "titulo_no_arquivo", value: r.fileTitle, evidenceStatus: "documented" });
  if (r.sourceFile) facts.push({ field: "arquivo_de_origem", value: r.sourceFile, evidenceStatus: "documented" });
  if (r.review) facts.push({ field: "conferir_antes_de_publicar", value: r.review, evidenceStatus: "pending" });
  return facts;
}

export async function importCatalog(dir: string) {
  const catalog = JSON.parse(readFileSync(join(dir, "catalog.json"), "utf8")) as Catalog;
  const pad = padder(catalog.records);
  if (catalog.newCollection && catalog.codePrefix) {
    await db
      .insert(schema.collections)
      .values({ ...catalog.newCollection, code: catalog.codePrefix, slug: catalog.collection, isPublic: false })
      .onConflictDoNothing();
  }
  const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, catalog.collection));
  // Sem a coleção, as obras ficariam soltas e a próxima execução as pularia.
  if (!collection && catalog.codePrefix) throw new Error(`coleção ${catalog.collection} não encontrada`);
  const sourceOf = (r: CatalogRecord) => `${catalog.source}#p${pad(r.id)}`;
  const existing = await db
    .select({ importSource: schema.artworks.importSource })
    .from(schema.artworks)
    .where(inArray(schema.artworks.importSource, catalog.records.map(sourceOf)));
  const known = new Set(existing.map((e) => e.importSource));
  const queue = catalog.records.filter((r) => !known.has(sourceOf(r)));
  const created = queue.length;
  const skipped = catalog.records.length - created;

  const importRecord = async (r: CatalogRecord) => {
    const importSource = sourceOf(r);

    const file = join(dir, `${pad(r.id)}.webp`);
    const buf = readFileSync(file);
    const checksum = createHash("sha256").update(buf).digest("hex");
    const naming = namingFor(catalog, r, pad(r.id));
    const altTitle = naming.curatorialTitle ?? (catalog.codePrefix ? r.title : "");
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
          alt: altTitle ? `${altTitle}, de Marcio Vitale` : catalog.codePrefix ? r.description : null,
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
          ...naming,
          status: "draft",
          isPublic: false,
          rightsStatus: "pending",
          narrativeShort: r.description || null,
          importSource,
        })
        .returning({ id: schema.artworks.id });

      await tx.insert(schema.artworkMedia).values({ artworkId: art.id, assetId, role: "front" });
      await tx.insert(schema.artworkFacts).values(factsFor(catalog, r).map((f) => ({ ...f, artworkId: art.id, source: importSource })));
      if (collection) {
        await tx
          .insert(schema.collectionArtworks)
          .values({ collectionId: collection.id, artworkId: art.id, nucleus, position: r.id })
          .onConflictDoNothing();
      }
    });
  };

  const pending = [...queue];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let r = pending.shift(); r; r = pending.shift()) await importRecord(r);
    }),
  );
  console.log(`import:catalog ${catalog.collection}: ${created} obras novas em rascunho, ${skipped} já existentes.`);
}

/** Marca a ficha já preenchida: depois disso o que valer é o CMS, mesmo que o autor apague um campo. */
const FILLED = "ficha_preenchida";

const seoFor = (title: string, r: CatalogRecord, collection: string) => {
  const text = `${title}: ${r.description} Obra de Marcio Vitale, coleção ${collection}.`;
  return text.length <= 300 ? text : `${text.slice(0, 297).replace(/\s+\S*$/, "")}…`;
};

/**
 * Completa as fichas importadas em rascunho: título proposto, leitura, ano da assinatura, técnica, cores e busca.
 * Só preenche campo vazio (ou ainda com o valor da importação) e só uma vez por obra. Não publica nada.
 */
export async function fillRecords(dir: string) {
  const catalog = JSON.parse(readFileSync(join(dir, "catalog.json"), "utf8")) as Catalog;
  if (!catalog.codePrefix) return;
  const pad = padder(catalog.records);
  const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, catalog.collection));
  if (!collection) throw new Error(`coleção ${catalog.collection} não encontrada`);

  const texts = catalog.collectionText;
  if (texts) {
    const patch: Partial<CollectionTexts> = {};
    if (collection.bodyMd === texts.replaces.bodyMd) patch.bodyMd = texts.bodyMd;
    if (collection.curatorialNote === texts.replaces.curatorialNote) patch.curatorialNote = texts.curatorialNote;
    if (Object.keys(patch).length) await db.update(schema.collections).set({ ...patch, updatedAt: new Date() }).where(eq(schema.collections.id, collection.id));
  }

  const sourceOf = (r: CatalogRecord) => `${catalog.source}#p${pad(r.id)}`;
  const arts = await db.select().from(schema.artworks).where(inArray(schema.artworks.importSource, catalog.records.map(sourceOf)));
  const done = new Set(
    arts.length
      ? (await db.select({ id: schema.artworkFacts.artworkId }).from(schema.artworkFacts).where(and(eq(schema.artworkFacts.field, FILLED), inArray(schema.artworkFacts.artworkId, arts.map((a) => a.id))))).map((f) => f.id)
      : [],
  );
  const bySource = new Map(arts.map((a) => [a.importSource, a]));
  const pending = catalog.records.flatMap((r) => {
    const a = bySource.get(sourceOf(r));
    return a && a.status === "draft" && !done.has(a.id) && r.reading ? [{ r, a }] : [];
  });
  const total = pending.length;

  const fill = async ({ r, a }: (typeof pending)[number]) => {
    const placeholder = namingFor(catalog, r, pad(r.id)).provisionalTitle;
    const provisionalTitle = r.proposedTitle && a.provisionalTitle === placeholder ? r.proposedTitle : a.provisionalTitle;
    const title = displayTitle({ ...a, provisionalTitle });
    const year = r.signatureYear ?? null;
    const dated = a.creationDate !== null || a.creationYear !== null;
    const source = sourceOf(r);
    await db.transaction(async (tx) => {
      await tx
        .update(schema.artworks)
        .set({
          provisionalTitle,
          ...(year && !dated ? { creationDate: String(year), creationPrecision: "ano", creationYear: year } : {}),
          medium: a.medium ?? r.medium ?? null,
          support: a.support ?? catalog.support ?? "Arquivo digital",
          signature: a.signature ?? r.signature ?? (year ? `"byVitale${year} @marciovitale", na frente` : null),
          narrativeLong: a.narrativeLong ?? r.reading,
          techniqueTags: a.techniqueTags.length ? a.techniqueTags : (r.techniques ?? ["digital-ipad"]),
          colorTags: a.colorTags.length ? a.colorTags : (r.colors ?? []),
          seoDescription: a.seoDescription ?? seoFor(title, r, collection.title),
          updatedAt: new Date(),
        })
        .where(eq(schema.artworks.id, a.id));
      // Texto alternativo descreve a imagem; o título vem antes para situar quem usa leitor de tela.
      await tx.update(schema.assets).set({ alt: `${title}. ${r.description}` }).where(eq(schema.assets.sourceLocator, source));
      const facts: FactInput[] = [
        { field: "tecnica_data_dimensoes", value: `${r.medium}, ${catalog.mediumBasis ?? "deduzido das imagens (páginas de iPad)"}; ano lido na assinatura. Imagem recebida: ${r.receivedSize ?? `${r.w} × ${r.h} px`}. A confirmar pelo autor.`, evidenceStatus: "pending" },
        { field: FILLED, value: `${catalog.filledOn ?? "2026-12-22"}: título proposto, leitura, técnica, cores e busca`, evidenceStatus: "pending" },
      ];
      for (const f of facts) {
        await tx
          .insert(schema.artworkFacts)
          .values({ ...f, artworkId: a.id, source })
          .onConflictDoUpdate({ target: [schema.artworkFacts.artworkId, schema.artworkFacts.field], set: { value: f.value, evidenceStatus: f.evidenceStatus } });
      }
    });
  };
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let p = pending.shift(); p; p = pending.shift()) await fill(p);
    }),
  );
  console.log(`import:catalog ${catalog.collection}: ${total} fichas preenchidas.`);
}

async function main() {
  if (!existsSync(ROOT)) return;
  for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
    const dir = join(ROOT, entry.name);
    if (entry.isDirectory() && existsSync(join(dir, "catalog.json"))) {
      await importCatalog(dir);
      await fillRecords(dir);
    }
  }
}

// Só roda como script; os testes importam importCatalog diretamente.
if (process.argv[1]?.endsWith("import-catalog.ts")) {
  main()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
