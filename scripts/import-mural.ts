/**
 * Leva para o mural os textos que o autor escolheu publicar (content-import/mural/textos.json).
 * Roda no vercel-build e é idempotente: a origem fica em meta.importSource, e texto já importado não é tocado,
 * mesmo que o autor o tenha editado ou tirado do ar no painel.
 *
 * O arquivo só recebe texto com autorização expressa do autor para publicar; por isso a importação já publica.
 *
 * Uso: pnpm import:mural
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { createContent, publishNow } from "@/modules/content/service";
import { freeMuralSlug } from "@/modules/mural/cms";
import { MURAL_KINDS, MURAL_TYPES } from "@/modules/mural/kinds";
import { spotifyUrl } from "@/modules/music/spotify";

const TextSchema = z.object({
  n: z.number().int().positive(),
  type: z.enum(MURAL_TYPES),
  title: z.string().min(1).max(200),
  body: z.string().min(1),
  writtenAt: z.string().max(60).nullable(),
  /** Endereço do álbum em Música & Composição. */
  album: z.string().nullable(),
  trackUrl: z.string().refine((u) => spotifyUrl(u) !== null, "link do Spotify inválido").nullable(),
});
const FileSchema = z.object({ source: z.string().min(1), authorization: z.string().min(1), texts: z.array(TextSchema) });
export type MuralFile = z.input<typeof FileSchema>;

const FILE = resolve(process.cwd(), "content-import/mural/textos.json");

export async function importMural(raw: unknown) {
  const file = FileSchema.parse(raw);
  const versions = await db
    .select({ contentId: schema.contentVersions.contentId, source: sql<string>`${schema.contentVersions.meta}->>'importSource'` })
    .from(schema.contentVersions)
    .where(sql`${schema.contentVersions.meta}->>'importSource' like ${`${file.source}#%`}`);
  const known = new Map(versions.map((v) => [v.source, v.contentId]));
  let created = 0;
  // Do último para o primeiro: o mural mostra o mais recente antes, e assim a ordem da lista do autor se mantém.
  for (const t of [...file.texts].sort((a, b) => b.n - a.n)) {
    const importSource = `${file.source}#${t.n}`;
    const already = known.get(importSource);
    if (already) {
      await finishInterrupted(already);
      continue;
    }
    const meta: Record<string, unknown> = { importSource };
    if (t.writtenAt) meta.writtenAt = t.writtenAt;
    if (t.album) meta.album = t.album;
    if (t.trackUrl) meta.externalUrl = t.trackUrl;
    const { vertical } = MURAL_KINDS.find((k) => k.type === t.type)!;
    const c = await createContent({ type: t.type, vertical, slug: await freeMuralSlug(t.title), title: t.title, bodyMd: t.body, meta }, null);
    await publishNow(c.id, null);
    created++;
  }
  return { created, skipped: file.texts.length - created };
}

/** Build interrompido entre criar e publicar: conclui só o texto que nunca foi ao ar nem mexido (uma única versão). */
async function finishInterrupted(contentId: string) {
  const [c] = await db
    .select({ id: schema.contents.id })
    .from(schema.contents)
    .where(and(eq(schema.contents.id, contentId), sql`${schema.contents.publishedAt} is null and ${schema.contents.status} in ('draft', 'in_review', 'approved')`));
  if (!c) return;
  const versions = await db.select({ id: schema.contentVersions.id }).from(schema.contentVersions).where(eq(schema.contentVersions.contentId, contentId));
  if (versions.length === 1) await publishNow(contentId, null);
}

async function main() {
  if (!existsSync(FILE)) return;
  const r = await importMural(JSON.parse(readFileSync(FILE, "utf8")));
  console.log(`import:mural: ${r.created} textos publicados, ${r.skipped} já existentes.`);
}

// Só roda como script; os testes importam importMural diretamente.
if (process.argv[1]?.endsWith("import-mural.ts")) {
  main()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
