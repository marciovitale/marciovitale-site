/** Leitura do RSS público de uma publicação do Substack (título, resumo, capa e data; nunca o texto completo). */
export type Article = { url: string; title: string; summary: string | null; image: string | null; date: string | null };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decode(s: string) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}

function tag(xml: string, name: string): string | null {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  if (!m) return null;
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(m[1]);
  // O Substack escreve entidades (&#231;) também dentro de CDATA.
  return decode(cdata ? cdata[1] : m[1]).trim() || null;
}

/** Endereço do RSS quando o canal é uma publicação do Substack (nome.substack.com). O perfil @nome não tem RSS. */
export function substackFeedUrl(accountUrl: string): string | null {
  const m = /^https:\/\/([a-z0-9-]+)\.substack\.com(?:\/|$)/.exec(accountUrl);
  return m && m[1] !== "www" ? `https://${m[1]}.substack.com/feed` : null;
}

export function parseRss(xml: string, host: string, limit = 12): Article[] {
  const out: Article[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const url = tag(item, "link");
    const title = tag(item, "title");
    if (!title || !url?.startsWith(`https://${host}/`)) continue;
    const image = decode(/<enclosure\s[^>]*?url="([^"]+)"/.exec(item)?.[1] ?? "");
    const date = new Date(tag(item, "pubDate") ?? "");
    out.push({
      url,
      title,
      summary: tag(item, "description")?.slice(0, 300) ?? null,
      image: image.startsWith("https://substackcdn.com/") ? image : null,
      date: Number.isNaN(date.getTime()) ? null : date.toISOString(),
    });
    if (out.length === limit) break;
  }
  return out;
}
