import { marked, type Tokens } from "marked";

export type BookQuote = { text: string; source: string | null };

/** Capa de livro: arquivo do próprio site (/media/…) ou da mídia aprovada (Vercel Blob). Outros endereços são ignorados. */
export function bookCover(meta: Record<string, unknown> | null | undefined): string | null {
  const u = meta?.coverUrl;
  return typeof u === "string" && isBookCoverUrl(u) ? u : null;
}

export function isBookCoverUrl(u: string): boolean {
  return /^\/media\/[a-z0-9/_-]+\.(webp|jpe?g|png|avif)$/i.test(u) || /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>]+$/i.test(u);
}

/** Citações do livro: blocos ">" do Markdown; um último parágrafo iniciado por travessão é a fonte. */
export function bookQuotes(md: string): BookQuote[] {
  return marked
    .lexer(md ?? "")
    .filter((t): t is Tokens.Blockquote => t.type === "blockquote")
    .map((q) => {
      const parts = q.tokens.filter((t): t is Tokens.Paragraph => t.type === "paragraph").map((p) => p.text.trim());
      const last = parts.at(-1);
      const source = parts.length > 1 && last && /^[—–-]\s*/.test(last) ? last.replace(/^[—–-]\s*/, "") : null;
      return { text: (source ? parts.slice(0, -1) : parts).join(" "), source };
    })
    .filter((q) => q.text);
}
