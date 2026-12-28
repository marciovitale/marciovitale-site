import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bookCover, bookQuotes, isBookCoverUrl } from "@/modules/content/books";

describe("livros", () => {
  it("lê as citações e a fonte do Markdown", () => {
    const quotes = bookQuotes(readFileSync("content-import/livros/orqestra.md", "utf8"));
    expect(quotes).toHaveLength(6);
    expect(quotes[0]).toEqual({ text: "“Regime é a forma como o poder circula dentro da organização.”", source: "ORQESTRA, Glossário Essencial" });
    expect(bookQuotes("> só a frase")).toEqual([{ text: "só a frase", source: null }]);
  });

  it("só aceita capa do próprio site ou da mídia aprovada", () => {
    expect(isBookCoverUrl("/media/livros/orqestra.webp")).toBe(true);
    expect(isBookCoverUrl("https://abc.public.blob.vercel-storage.com/capa.webp")).toBe(true);
    expect(isBookCoverUrl("https://exemplo.com/capa.webp")).toBe(false);
    expect(isBookCoverUrl("//exemplo.com/capa.webp")).toBe(false);
    expect(bookCover({})).toBeNull();
  });
});
