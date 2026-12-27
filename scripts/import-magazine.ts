/**
 * Publica na revista os textos do autor trazidos da cópia de dados do LinkedIn (content-import/revista/).
 * Roda no vercel-build e é idempotente: só cria o que ainda não existe. Depois de criado, o texto é do CMS,
 * e nada aqui sobrescreve uma edição, um arquivamento ou uma troca de capa feita por lá.
 *
 * index.json traz título, data, link original e tipo (edição ou artigo); cada texto fica em <slug>.md.
 * Entram só textos já publicados pelo autor no LinkedIn e completos.
 *
 * Uso: pnpm import:magazine
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createContent, publishNow } from "@/modules/content/service";
import type { EditionKind } from "@/modules/revista/types";

type Entry = { slug: string; kind: EditionKind; title: string; summary: string | null; date: string; url: string };

export async function importMagazine(dir = resolve("content-import/revista")) {
  const entries = JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) as Entry[];
  let created = 0;
  for (const e of entries) {
    const sameSlug = and(eq(schema.contents.type, "article"), eq(schema.contents.slug, e.slug));
    const [existing] = await db.select({ id: schema.contents.id }).from(schema.contents).where(sameSlug);
    if (existing) continue;
    const { id } = await createContent({
      type: "article",
      vertical: "gestao-lideranca",
      slug: e.slug,
      title: e.title,
      summary: e.summary,
      bodyMd: readFileSync(join(dir, `${e.slug}.md`), "utf8").trimEnd(),
      meta: { magazine: true, magazineKind: e.kind, magazineDate: e.date, externalUrl: e.url, externalLabel: "LinkedIn" },
    }, null);
    await publishNow(id, null);
    // A data pública é a da publicação original.
    await db.update(schema.contents).set({ publishedAt: new Date(`${e.date}T15:00:00.000Z`) }).where(eq(schema.contents.id, id));
    created++;
  }
  console.log(`revista: ${created} texto(s) novo(s), ${entries.length - created} já existente(s)`);
}

// Só roda como script; os testes importam importMagazine diretamente.
if (process.argv[1]?.endsWith("import-magazine.ts")) {
  importMagazine()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
