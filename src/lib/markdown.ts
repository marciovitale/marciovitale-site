import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

/**
 * Renderiza Markdown do CMS em HTML sanitizado: sem script, iframe, estilos inline
 * ou URLs javascript:. Quebras de linha são preservadas (poesia).
 */
export function renderMarkdown(md: string, opts: { preserveBreaks?: boolean } = {}): string {
  const html = marked.parse(md ?? "", { async: false, gfm: true, breaks: opts.preserveBreaks ?? false }) as string;
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "em", "b", "i", "u", "s", "blockquote", "ul", "ol", "li",
      "h2", "h3", "h4", "a", "code", "pre", "hr", "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: { a: ["href", "title", "rel", "target"], img: ["src", "alt", "width", "height", "loading"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
      img: sanitizeHtml.simpleTransform("img", { loading: "lazy" }),
    },
  });
}

export function readingMinutes(md: string): number {
  const words = (md ?? "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
