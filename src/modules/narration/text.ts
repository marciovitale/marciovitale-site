import { createHash } from "node:crypto";
import { marked } from "marked";

/** Converte Markdown do CMS em texto corrido para leitura em voz alta. */
export function speechFromMarkdown(md: string): string {
  // Marcações de letra em linha própria ("[Refrão]") orientam a leitura, não são lidas em voz alta.
  const text = (md ?? "").replace(/^[ \t]*\[[^\]\n]+\][ \t]*$/gm, "");
  const html = marked.parse(text, { async: false, gfm: true, breaks: true }) as string;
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

/** Texto narrado da apresentação de uma vertical. */
export const verticalNarrationText = (v: { title: string; description: string }) => `${v.title}. ${v.description}`;

/** Texto narrado de uma coleção: título, apresentação e nota curatorial. */
export const collectionNarrationText = (c: { title: string; bodyMd?: string | null; curatorialNote?: string | null }) =>
  [`${c.title}.`, c.bodyMd ? speechFromMarkdown(c.bodyMd) : null, c.curatorialNote].filter(Boolean).join("\n\n");

/**
 * Texto narrado de uma obra. É leitura curatorial e é anunciado como tal (não é intenção declarada do artista).
 * O código de inventário de "Sem título (MV-GC-P01)" não é lido em voz alta. Sem texto curatorial, não há narração.
 */
export function artworkNarrationText(a: { title: string; narrativeShort: string | null; narrativeLong: string | null }): string | null {
  const body = [a.narrativeShort, a.narrativeLong].map((t) => t?.trim()).filter(Boolean);
  if (!body.length) return null;
  return [`${a.title.replace(/\s*\(MV-[^)]*\)$/, "").replace(/[.!?]?$/, ".")} Leitura curatorial.`, ...body].join("\n\n");
}

export const narrationHash = (text: string) => createHash("sha256").update(text.normalize("NFC")).digest("hex");

/** Marcador da narração no campo assets.source_locator: o mesmo texto nunca é gerado duas vezes. */
export const narrationLocator = (text: string) => `narration:${narrationHash(text)}`;
