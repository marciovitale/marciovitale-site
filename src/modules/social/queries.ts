import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import { listEditions } from "@/modules/revista/queries";
import { parsePost, profileFeed } from "./embed";
import { feedDate } from "./feed";
import { magazinePath } from "./magazine";
import { parseRss, substackFeedUrl, type Article } from "./rss";

export type NetworkPost = { id: string; url: string; caption: string | null; embed: string | null; magazine: string | null };
export type Network = { id: string; provider: string; handle: string; url: string; feed: string | null; articles: (Article & { magazine: string | null })[]; posts: NetworkPost[] };

/** Textos mais recentes do Substack. Se a rede não responder, a seção fica com o link e tenta de novo em minutos. */
async function substackArticles(feedUrl: string): Promise<Article[]> {
  "use cache";
  cacheTag("social");
  try {
    const r = await fetch(feedUrl, { signal: AbortSignal.timeout(8000), headers: { accept: "application/rss+xml, application/xml" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const articles = parseRss(await r.text(), new URL(feedUrl).hostname);
    cacheLife("hours");
    return articles;
  } catch (e) {
    console.warn(JSON.stringify({ level: "warn", msg: "social.substack_feed", error: e instanceof Error ? e.message : "erro" }));
    cacheLife("minutes");
    return [];
  }
}

/** Só perfis confirmados pelo owner e marcados como públicos, com as publicações que podem aparecer. */
export async function listNetworks(): Promise<Network[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("social");
  const a = schema.socialAccounts;
  const accounts = await db.select().from(a).where(and(eq(a.confirmed, true), eq(a.isPublic, true))).orderBy(asc(a.sort));
  if (!accounts.length) return [];
  const f = schema.socialFeedItems;
  const items = await db.select().from(f).where(and(eq(f.isPublic, true), inArray(f.accountId, accounts.map((x) => x.id)))).orderBy(desc(feedDate));
  const articles = await Promise.all(accounts.map((x) => {
    const rss = x.showFeed && x.provider === "substack" ? substackFeedUrl(x.url) : null;
    return rss ? substackArticles(rss) : [];
  }));
  const editions = (await listEditions()).map((e) => ({ slug: e.slug, url: e.source?.url ?? null }));
  return accounts.map((x, n) => ({
    id: x.id,
    provider: x.provider,
    handle: x.handle,
    url: x.url,
    feed: x.showFeed ? profileFeed(x.provider, x.url) : null,
    articles: articles[n].map((a) => ({ ...a, magazine: magazinePath(a.url, editions) })),
    posts: items
      .filter((i) => i.accountId === x.id)
      .map((i) => ({ id: i.id, url: i.url, caption: i.caption, embed: parsePost(x.provider, x.url, i.url)?.embed ?? null, magazine: magazinePath(i.url, editions) })),
  }));
}
