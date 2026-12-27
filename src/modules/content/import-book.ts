import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createContent, publishNow, type DraftInput } from "./service";

export type BookImport = { slug: string } & DraftInput;

/** Cria e publica um livro uma única vez por banco. Retorna false se já foi importado ou se o slug já existe. */
export async function importBook(book: BookImport): Promise<boolean> {
  const { slug, ...draft } = book;
  const key = `import.book.${slug}`;
  const [done] = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, key));
  if (done) return false;
  let [content] = await db
    .select({ id: schema.contents.id, status: schema.contents.status })
    .from(schema.contents)
    .where(and(eq(schema.contents.type, "book"), eq(schema.contents.slug, slug)));
  const existed = !!content;
  if (!existed) {
    content = await createContent({ type: "book", vertical: "autor-escritor", slug, ...draft }, null);
    await publishNow(content.id, null);
  }
  await db.insert(schema.siteSettings).values({ key, value: 1 }).onConflictDoNothing();
  return !existed;
}
