import { createHash } from "node:crypto";
import { marked } from "marked";

/** Converte Markdown do CMS em texto corrido para leitura em voz alta. */
export function speechFromMarkdown(md: string): string {
  const html = marked.parse(md ?? "", { async: false, gfm: true, breaks: true }) as string;
  return html
    .replace(/<img[^>]*>/gi, " ")
    .replace(/<\/(p|h[1-6]|li|blockquote|tr|pre)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Resumo só entra na leitura quando não repete o começo do texto. */
export function summaryIsRepeated(summary: string | null | undefined, bodyMd: string): boolean {
  if (!summary) return true;
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 120);
  return norm(speechFromMarkdown(bodyMd)).startsWith(norm(summary));
}

/** Texto narrado de um conteúdo do CMS: título, resumo (se não repetido) e corpo. */
export function contentNarrationText(c: { title: string; summary?: string | null; bodyMd: string }): string {
  const parts = [c.title.trim().replace(/[.!?]?$/, ".")];
  if (!summaryIsRepeated(c.summary, c.bodyMd)) parts.push(c.summary!.trim());
  const body = speechFromMarkdown(c.bodyMd);
  if (body) parts.push(body);
  return parts.join("\n\n");
}

export const narrationHash = (text: string) => createHash("sha256").update(text.normalize("NFC")).digest("hex");

/** Marcador da narração no campo assets.source_locator: o mesmo texto nunca é gerado duas vezes. */
export const narrationLocator = (text: string) => `narration:${narrationHash(text)}`;
