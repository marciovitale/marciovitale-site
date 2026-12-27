import "server-only";
import { listPublished } from "@/modules/content/queries";
import { imageSources } from "@/modules/art/flipbooks";
import { cacheLife, cacheTag } from "next/cache";
import { renderMarkdown } from "@/lib/markdown";
import { cleanIssueHtml, firstImage, withoutLeadImage } from "./html";
import { substackEditions } from "./substack";
import type { Edition } from "./types";

type Meta = { magazine?: boolean; magazineKind?: string; magazineCoverId?: string; magazineDate?: string; externalUrl?: string; externalLabel?: string };

/** Artigos do CMS marcados com "Incluir na revista": edições da newsletter do LinkedIn e artigos avulsos. */
export async function cmsEditions(): Promise<Edition[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("content", "art");
  const rows = (await listPublished({ type: "article", limit: 500 })).filter((c) => (c.meta as Meta).magazine === true);
  const covers = await imageSources(rows.flatMap((c) => (c.meta as Meta).magazineCoverId ?? []));
  return rows.map((c) => {
    const m = c.meta as Meta;
    const html = cleanIssueHtml(renderMarkdown(c.bodyMd));
    const chosen = covers.find((s) => s.id === m.magazineCoverId && s.live && s.url);
    return {
      kind: m.magazineKind === "artigo" ? "artigo" : "edicao",
      slug: c.slug,
      title: c.title,
      dek: c.summary,
      // Meio-dia em Brasília: a data digitada não muda de dia com o fuso.
      date: m.magazineDate ? `${m.magazineDate}T15:00:00.000Z` : c.publishedAt ? new Date(c.publishedAt).toISOString() : null,
      cover: chosen ? { url: chosen.url!, alt: chosen.alt } : firstImage(html),
      html: chosen ? html : withoutLeadImage(html),
      source: m.externalUrl ? { label: m.externalLabel ?? new URL(m.externalUrl).hostname.replace(/^www\./, ""), url: m.externalUrl } : null,
    };
  });
}

/** Da mais nova para a mais antiga. O mesmo texto no CMS e no Substack aparece uma vez só, na versão do CMS. */
export function mergeEditions(cms: Edition[], feed: Edition[]): Edition[] {
  const seen = new Set<string>();
  return [...cms, ...feed]
    .filter((e) => {
      const keys = [e.slug, e.source?.url].filter((k): k is string => Boolean(k));
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export async function listEditions(): Promise<Edition[]> {
  const [cms, feed] = await Promise.all([cmsEditions(), substackEditions()]);
  return mergeEditions(cms, feed);
}
