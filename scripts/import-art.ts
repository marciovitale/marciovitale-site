/**
 * Importação do acervo a partir de private-import/ (fora do Git).
 *
 *   pnpm import:art                 → DRY-RUN (padrão): extrai para private-import/.work/<run>,
 *                                     gera manifest JSON+CSV e contact sheet local. Nada vai ao banco.
 *   pnpm import:art -- --commit <run>  → cria assets PRIVADOS e obras candidatas em rascunho,
 *                                     idempotente por (sha256, source_locator). Nada fica público,
 *                                     nada recebe preço, SKU ou certificado.
 *
 * Regras (05 §4): não executar scripts embutidos; nomes de anexos são saneados (sem paths);
 * deduplicação exata por SHA-256; variações não são apagadas, só sinalizadas.
 */
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { imageSize } from "image-size";

const ROOT = resolve(process.cwd(), "private-import");
const WORK = join(ROOT, ".work");
const MANIFESTS = join(ROOT, "manifests");
const MAX_SOURCE_BYTES = 1024 * 1024 * 1024; // 1 GB por arquivo-fonte
const DPI = 150;

// Títulos curatoriais adotados pelo autor (05 §3), por página do PDF de Geometria Caótica.
const GC_TITLES: Record<number, { title: string; nucleus: string }> = {
  6: { title: "Anatomia das Conexões", nucleus: "Anatomia das conexões" },
  9: { title: "Organismo Sistêmico", nucleus: "Anatomia das conexões" },
  12: { title: "Campo de Propagação", nucleus: "O caos organizado" },
  20: { title: "Frequências Cromáticas", nucleus: "A gramática da ordem" },
  22: { title: "Arquitetura Modular", nucleus: "A gramática da ordem" },
  25: { title: "Geometria Suturada", nucleus: "Anatomia das conexões" },
  29: { title: "Identidade Circuitada", nucleus: "Anatomia das conexões" },
  48: { title: "Código Cromático", nucleus: "A gramática da ordem" },
  59: { title: "Labirinto das Conexões", nucleus: "O caos organizado" },
  62: { title: "Simetria Instável", nucleus: "A gramática da ordem" },
  66: { title: "Sem Sentido", nucleus: "O caos organizado" },
  68: { title: "Arquitetura Impossível", nucleus: "A geometria do impossível" },
  73: { title: "Dobraduras do Caos", nucleus: "A geometria do impossível" },
};

export type ManifestRow = {
  source_file_sha256: string;
  source_locator: string;
  original_filename: string;
  asset_sha256: string;
  asset_path: string;
  width: number | null;
  height: number | null;
  mime: string;
  proposed_title: string;
  nucleus: string;
  collection: string;
  review_status: "candidate" | "duplicate" | "failed";
  rights_status: "pending";
  notes: string;
};

const sha256File = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const run = (cmd: string, args: string[]) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });

/** Nome seguro: só basename, ASCII simples, sem "..", sem barras. */
export function safeName(name: string, fallback: string): string {
  const b = basename(name.replace(/\\/g, "/"))
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return b || fallback;
}

function collectionFor(file: string): string {
  const n = file.normalize("NFC").toLowerCase();
  if (n.includes("geometria")) return "geometria-caotica";
  if (n.includes("abstrato")) return "abstrato-absurdo";
  return "";
}

function mimeOf(p: string): string {
  const head = readFileSync(p).subarray(0, 12);
  if (head[0] === 0x89 && head[1] === 0x50) return "image/png";
  if (head[0] === 0xff && head[1] === 0xd8) return "image/jpeg";
  if (head.toString("ascii", 0, 4) === "RIFF" && head.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (head.toString("ascii", 0, 4) === "%PDF") return "application/pdf";
  return "application/octet-stream";
}

function describeImage(p: string) {
  try {
    const d = imageSize(readFileSync(p));
    return { width: d.width ?? null, height: d.height ?? null };
  } catch {
    return { width: null, height: null };
  }
}

/**
 * Salva o anexo N no caminho `out` escolhido por nós (o nome vindo do PDF nunca vira caminho).
 * Usa pdfdetach -save -o; se indisponível, cai para pypdf (python3 -I, sem rede).
 */
function saveAttachment(src: string, idx: number, out: string) {
  try {
    run("pdfdetach", ["-save", String(idx), "-o", out, src]);
    if (existsSync(out)) return;
  } catch {
    /* tenta o fallback */
  }
  const py = [
    "import sys, pypdf",
    "files = list(pypdf.PdfReader(sys.argv[1]).attachment_list)",
    "f = files[int(sys.argv[2]) - 1]",
    "open(sys.argv[3], 'wb').write(f.content)",
  ].join("\n");
  run("python3", ["-I", "-c", py, src, String(idx), out]);
}

function processPdf(src: string, outDir: string): ManifestRow[] {
  const rows: ManifestRow[] = [];
  const srcSha = sha256File(src);
  const fname = basename(src);
  const collection = collectionFor(fname);
  const isGC = collection === "geometria-caotica";

  // 1) Arquivos incorporados (PDF Portfolio, ex.: Abstrato-Absurdo). Extração um a um, com nome saneado.
  let embedded: { idx: number; name: string }[] = [];
  try {
    const list = run("pdfdetach", ["-list", src]);
    embedded = list
      .split("\n")
      .map((l) => l.match(/^\s*(\d+):\s*(.+)$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => ({ idx: Number(m[1]), name: m[2].trim().replace(/^'(.*)'$/, "$1") }));
  } catch {
    embedded = [];
  }
  if (embedded.length) {
    const dir = join(outDir, "embedded");
    mkdirSync(dir, { recursive: true });
    for (const e of embedded) {
      const out = join(dir, `${String(e.idx).padStart(4, "0")}_${safeName(e.name, `file${e.idx}`)}`);
      const locator = `embedded:${e.idx}:${e.name}`;
      try {
        saveAttachment(src, e.idx, out);
        const mime = mimeOf(out);
        rows.push({
          source_file_sha256: srcSha,
          source_locator: locator,
          original_filename: e.name,
          asset_sha256: sha256File(out),
          asset_path: relative(ROOT, out),
          ...describeImage(out),
          mime,
          proposed_title: "",
          nucleus: "",
          collection,
          review_status: mime.startsWith("image/") ? "candidate" : "failed",
          rights_status: "pending",
          notes: mime.startsWith("image/") ? "título original desconhecido" : `tipo não suportado (${mime}); revisar manualmente`,
        });
      } catch (err) {
        rows.push(failRow(srcSha, locator, e.name, collection, err));
      }
    }
  }

  // 2) Páginas renderizadas (Geometria Caótica: uma página = um registro candidato, não um original físico).
  const info = run("pdfinfo", [src]);
  const pages = Number(info.match(/Pages:\s+(\d+)/)?.[1] ?? 0);
  if (!embedded.length || pages > 1) {
    const dir = join(outDir, "pages");
    mkdirSync(dir, { recursive: true });
    run("pdftoppm", ["-r", String(DPI), "-png", src, join(dir, "p")]);
    const files = readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
    for (const f of files) {
      const page = Number(f.match(/(\d+)\.png$/)?.[1]);
      const p = join(dir, f);
      const t = isGC ? GC_TITLES[page] : undefined;
      rows.push({
        source_file_sha256: srcSha,
        source_locator: `page:${page}`,
        original_filename: fname,
        asset_sha256: sha256File(p),
        asset_path: relative(ROOT, p),
        ...describeImage(p),
        mime: "image/png",
        proposed_title: t?.title ?? "",
        nucleus: t?.nucleus ?? "",
        collection,
        review_status: "candidate",
        rights_status: "pending",
        notes: [
          t ? "título curatorial adotado pelo autor; verificar imagem x página" : "título original desconhecido",
          "data/técnica/suporte pendentes",
          embedded.length ? "página de apresentação do Portfolio; provável não-obra" : "",
          isGC && page === 59 ? "capa sugerida (após aprovação)" : "",
        ]
          .filter(Boolean)
          .join("; "),
      });
    }
  }
  return rows;
}

function failRow(srcSha: string, locator: string, name: string, collection: string, err: unknown): ManifestRow {
  return {
    source_file_sha256: srcSha,
    source_locator: locator,
    original_filename: name,
    asset_sha256: "",
    asset_path: "",
    width: null,
    height: null,
    mime: "",
    proposed_title: "",
    nucleus: "",
    collection,
    review_status: "failed",
    rights_status: "pending",
    notes: `falha: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`,
  };
}

function processImage(src: string, outDir: string): ManifestRow[] {
  const sha = sha256File(src);
  return [
    {
      source_file_sha256: sha,
      source_locator: "file",
      original_filename: basename(src),
      asset_sha256: sha,
      asset_path: relative(ROOT, src),
      ...describeImage(src),
      mime: mimeOf(src),
      proposed_title: "",
      nucleus: "",
      collection: "",
      review_status: "candidate",
      rights_status: "pending",
      notes: "verificar correspondência (ex.: Patonauta / Sem título 2026) e direitos antes de vincular",
    },
  ];
  void outDir;
}

/** Marca duplicatas exatas (mesmo SHA) — mantém a primeira ocorrência como candidata. */
export function markDuplicates(rows: ManifestRow[]): ManifestRow[] {
  const seen = new Map<string, string>();
  return rows.map((r) => {
    if (!r.asset_sha256 || r.review_status === "failed") return r;
    const first = seen.get(r.asset_sha256);
    if (first) return { ...r, review_status: "duplicate", notes: `${r.notes}; duplicata exata de ${first}` };
    seen.set(r.asset_sha256, `${r.original_filename}#${r.source_locator}`);
    return r;
  });
}

const CSV_COLS: (keyof ManifestRow)[] = [
  "source_file_sha256", "source_locator", "original_filename", "asset_sha256", "width", "height", "mime",
  "proposed_title", "collection", "review_status", "rights_status", "notes", "nucleus", "asset_path",
];
function toCsv(rows: ManifestRow[]): string {
  const esc = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // proteção contra fórmula em planilhas
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [CSV_COLS.join(","), ...rows.map((r) => CSV_COLS.map((c) => esc(r[c])).join(","))].join("\n") + "\n";
}

function contactSheet(runId: string, rows: ManifestRow[]): string {
  const h = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const cells = rows
    .filter((r) => r.mime.startsWith("image/"))
    .map(
      (r) =>
        `<figure class="${r.review_status}"><img loading="lazy" src="../${h(r.asset_path)}" alt=""><figcaption>${h(
          r.source_locator,
        )}<br>${h(r.proposed_title || "—")}<br><small>${h(r.review_status)}</small></figcaption></figure>`,
    )
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><title>Contact sheet ${h(runId)}</title>
<style>body{font:12px system-ui;margin:16px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}
figure{margin:0;border:1px solid #ddd;padding:6px}img{width:100%;height:140px;object-fit:contain;background:#f6f6f6}
.duplicate{opacity:.45}.failed{outline:2px solid #c00}</style>
<h1>Contact sheet — ${h(runId)} (privado, não publicar)</h1><main>${cells}</main>`;
}

async function dryRun() {
  if (!existsSync(ROOT)) {
    mkdirSync(ROOT, { recursive: true });
    console.log(`Criei ${ROOT}. Coloque ali os PDFs/imagens do acervo e rode de novo.`);
    return;
  }
  const sources = readdirSync(ROOT)
    .filter((f) => !f.startsWith("."))
    .map((f) => join(ROOT, f))
    .filter((p) => statSync(p).isFile() && [".pdf", ".png", ".jpg", ".jpeg", ".webp"].includes(extname(p).toLowerCase()));
  if (!sources.length) {
    console.log("Nenhum arquivo suportado em private-import/ (pdf, png, jpg, webp).");
    return;
  }
  const runId = `${new Date().toISOString().replace(/[:.]/g, "-")}_${randomUUID().slice(0, 8)}`;
  const outRoot = join(WORK, runId);
  mkdirSync(MANIFESTS, { recursive: true });
  let rows: ManifestRow[] = [];
  for (const src of sources) {
    const size = statSync(src).size;
    if (size > MAX_SOURCE_BYTES) {
      rows.push(failRow("", "file", basename(src), "", new Error(`arquivo grande demais (${size} bytes)`)));
      continue;
    }
    const out = join(outRoot, safeName(basename(src, extname(src)), "fonte"));
    mkdirSync(out, { recursive: true });
    const kind = mimeOf(src);
    console.log(`→ ${basename(src)} (${(size / 1048576).toFixed(1)} MB, ${kind})`);
    try {
      rows.push(...(kind === "application/pdf" ? processPdf(src, out) : processImage(src, out)));
    } catch (err) {
      rows.push(failRow(sha256File(src), "file", basename(src), collectionFor(basename(src)), err));
    }
  }
  rows = markDuplicates(rows);
  const manifest = { runId, createdAt: new Date().toISOString(), mode: "dry-run", dpi: DPI, rows };
  writeFileSync(join(MANIFESTS, `${runId}.json`), JSON.stringify(manifest, null, 2), { flag: "wx" });
  writeFileSync(join(MANIFESTS, `${runId}.csv`), toCsv(rows), { flag: "wx" });
  writeFileSync(join(MANIFESTS, `${runId}.contact-sheet.html`), contactSheet(runId, rows), { flag: "wx" });

  const count = (s: string) => rows.filter((r) => r.review_status === s).length;
  const titled = rows.filter((r) => r.proposed_title).length;
  console.log(`\nRun ${runId}`);
  console.log(`  registros: ${rows.length} | candidatos: ${count("candidate")} | duplicatas: ${count("duplicate")} | falhas: ${count("failed")}`);
  console.log(`  com título curatorial: ${titled}`);
  console.log(`  manifest: private-import/manifests/${runId}.{json,csv}`);
  console.log(`  contact sheet: private-import/manifests/${runId}.contact-sheet.html`);
  console.log(`\nRevise o manifest. Para gravar como rascunhos privados: pnpm import:art -- --commit ${runId}`);
}

async function commit(runId: string) {
  const { db, schema } = await import("@/lib/db");
  const { and, eq } = await import("drizzle-orm");
  const manifest = JSON.parse(readFileSync(join(MANIFESTS, `${safeName(runId, "x")}.json`), "utf8")) as { rows: ManifestRow[] };
  const collections = new Map((await db.select().from(schema.collections)).map((c) => [c.slug, c.id]));
  let assetsNew = 0, artworksNew = 0, skipped = 0;
  let seq = (await db.select({ id: schema.artworks.id }).from(schema.artworks)).length;

  for (const r of manifest.rows) {
    if (r.review_status !== "candidate" || !r.mime.startsWith("image/")) { skipped++; continue; }
    // Idempotência: (checksum, source_locator) é único em assets.
    const locator = `${r.source_file_sha256}#${r.source_locator}`;
    const existing = await db
      .select()
      .from(schema.assets)
      .where(and(eq(schema.assets.checksumSha256, r.asset_sha256), eq(schema.assets.sourceLocator, locator)));
    if (existing[0]) { skipped++; continue; }

    await db.transaction(async (tx) => {
      const [asset] = await tx
        .insert(schema.assets)
        .values({
          // Original em alta resolução permanece privado e local até o upload privado ser configurado.
          storageKey: `private-import/${r.asset_path}`,
          url: null,
          visibility: "private",
          checksumSha256: r.asset_sha256,
          originalFilename: r.original_filename,
          mime: r.mime,
          width: r.width,
          height: r.height,
          bytes: statSync(join(ROOT, r.asset_path)).size,
          source: r.original_filename,
          sourceLocator: locator,
          rightsStatus: "pending",
          approved: false,
        })
        .returning();
      assetsNew++;
      seq++;
      const slugBase = r.proposed_title
        ? r.proposed_title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        : `candidato-${r.collection || "acervo"}-${seq}`;
      const [art] = await tx
        .insert(schema.artworks)
        .values({
          inventoryCode: `MV-IMP-${String(seq).padStart(4, "0")}`,
          slug: `${slugBase}-${r.asset_sha256.slice(0, 6)}`,
          curatorialTitle: r.proposed_title || null,
          status: "draft",
          isPublic: false,
          rightsStatus: "pending",
          importSource: `${r.original_filename}#${r.source_locator}`,
        })
        .returning();
      artworksNew++;
      await tx.insert(schema.artworkMedia).values({ artworkId: art.id, assetId: asset.id, role: "front" });
      const colId = collections.get(r.collection);
      if (colId) {
        await tx
          .insert(schema.collectionArtworks)
          .values({ collectionId: colId, artworkId: art.id, nucleus: r.nucleus || null })
          .onConflictDoNothing();
      }
    });
  }
  console.log(`commit ${runId}: assets novos ${assetsNew}, obras candidatas ${artworksNew}, ignorados ${skipped}. Tudo privado/rascunho.`);
}

const i = process.argv.indexOf("--commit");
(i >= 0 ? commit(process.argv[i + 1] ?? "") : dryRun())
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
