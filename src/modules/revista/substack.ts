import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cleanIssueHtml, firstImage, withoutLeadImage } from "./html";
import type { Edition } from "./types";

/** RSS público do Substack do autor: traz o texto completo dos 20 posts mais recentes. */
const FEED = process.env.SUBSTACK_FEED_URL ?? "https://marciovitale1.substack.com/feed";

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    const code = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
    if (code != null) return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    return NAMED[name.toLowerCase()] ?? all;
  });

function field(item: string, tag: string): string | null {
  const raw = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`))?.[1];
  if (raw == null) return null;
  const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1];
  return (cdata ?? decode(raw)).trim();
}

export function parseSubstackFeed(xml: string): Edition[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const link = field(item, "link");
    const slug = link?.match(/^https:\/\/[^/]+\/p\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1];
    const title = field(item, "title");
    const body = field(item, "content:encoded");
    if (!link || !slug || !title || !body) return [];
    const html = cleanIssueHtml(body);
    const enclosure = item.match(/<enclosure\b[^>]*>/)?.[0];
    const file = enclosure && /type="image\//.test(enclosure) ? enclosure.match(/\burl="(https:[^"]+)"/)?.[1] : undefined;
    const lead = firstImage(html);
    const time = Date.parse(field(item, "pubDate") ?? "");
    return [{
      kind: "edicao",
      slug,
      // Dentro de CDATA o Substack ainda manda entidades (&#225;).
      title: decode(title),
      dek: decode(field(item, "description") ?? "") || null,
      date: Number.isNaN(time) ? null : new Date(time).toISOString(),
      cover: file ? { url: decode(file), alt: lead?.alt ?? "" } : lead,
      html: withoutLeadImage(html),
      source: { label: "Substack", url: link },
    }];
  });
}

async function fetchFeed(): Promise<Edition[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("revista");
  const res = await fetch(FEED, { signal: AbortSignal.timeout(10_000), headers: { accept: "application/rss+xml, application/xml" } });
  // Lança em vez de devolver vazio: falha não fica guardada no cache como "sem edições".
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseSubstackFeed(await res.text());
}

export async function substackEditions(): Promise<Edition[]> {
  try {
    return await fetchFeed();
  } catch (e) {
    console.warn(`revista: não foi possível ler o Substack (${e instanceof Error ? e.message : "erro"})`);
    return [];
  }
}
