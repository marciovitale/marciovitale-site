import "server-only";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { extractLinks, parsePost } from "./embed";

/** Data da publicação quando a rede informa; senão, quando entrou no site. */
export const feedDate = sql`coalesce(${schema.socialFeedItems.postedAt}, ${schema.socialFeedItems.createdAt})`;

/** Guarda os links reconhecidos. A ordem colada é mantida: o primeiro link fica em primeiro. */
export async function addFeedLinks(accountId: string, text: string, caption: string | null) {
  const [account] = await db.select().from(schema.socialAccounts).where(eq(schema.socialAccounts.id, accountId));
  if (!account) throw new Error("Canal não encontrado.");
  const links = extractLinks(text);
  if (!links.length) throw new Error("Cole ao menos um link começando com https://");
  if (links.length > 50) throw new Error("Cole no máximo 50 links por vez.");
  if (caption && links.length > 1) throw new Error("A legenda vale para um link por vez.");
  const added: string[] = [];
  const rejected: string[] = [];
  let repeated = 0;
  const now = Date.now();
  for (const [i, link] of links.entries()) {
    const ref = parsePost(account.provider, account.url, link);
    if (!ref) {
      rejected.push(link);
      continue;
    }
    const r = await db
      .insert(schema.socialFeedItems)
      .values({ accountId, url: ref.url, caption, postedAt: ref.postedAt, createdAt: new Date(now - i) })
      .onConflictDoNothing()
      .returning({ id: schema.socialFeedItems.id });
    if (r.length) added.push(ref.url);
    else repeated++;
  }
  return { added, rejected, repeated };
}
