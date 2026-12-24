/**
 * Publica os livros do autor em Autor & Escritor (content-import/livros).
 * Roda no vercel-build, uma única vez por livro: depois disso, o que o autor editar, arquivar ou apagar no CMS é mantido.
 * Só apresentação: sem preço, SKU, botão de compra ou link de loja (ADR 0006).
 *
 * Uso: pnpm import:books
 */
import { readFileSync } from "node:fs";
import { importBook, type BookImport } from "@/modules/content/import-book";

const BOOKS: BookImport[] = [
  {
    slug: "orqestra",
    title: "ORQESTRA",
    summary: "O regime invisível que define o futuro das organizações.",
    bodyMd: readFileSync("content-import/livros/orqestra.md", "utf8"),
    seoTitle: "ORQESTRA, livro de Marcio Vitale",
    seoDescription: "ORQESTRA, de Marcio Vitale: o regime invisível que define o futuro das organizações. Capa, citações e apresentação do livro.",
    tags: ["livro", "orqestra", "gestão", "organizações"],
    meta: { coverUrl: "/media/livros/orqestra.webp", externalUrl: "https://www.orqestra.team", externalLabel: "Visitar o site do livro" },
  },
];

async function main() {
  for (const b of BOOKS) console.log(`livro ${b.slug}: ${(await importBook(b)) ? "publicado" : "já importado (mantido)"}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
