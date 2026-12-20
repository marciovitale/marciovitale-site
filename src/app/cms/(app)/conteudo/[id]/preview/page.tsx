import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { renderMarkdown } from "@/lib/markdown";

/** Pré-visualização autenticada (no-store, noindex) do rascunho atual. */
async function Preview({ params }: { params: Promise<{ id: string }> }) {
  await pageUser("content:write");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db
    .select({ c: schema.contents, v: schema.contentVersions })
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.draftVersionId))
    .where(eq(schema.contents.id, id));
  if (!row) notFound();
  return (
    <article className="mx-auto max-w-3xl">
      <p className="mb-6 rounded bg-amber-100 px-3 py-2 text-sm text-amber-900">Pré-visualização do rascunho v{row.v.versionNo} — não publicado.</p>
      <h1 className="text-4xl text-navy">{row.v.title}</h1>
      {row.v.summary && <p className="mt-3 text-xl text-ink/75">{row.v.summary}</p>}
      <div className={row.c.type === "poem" ? "poem mt-8" : "prose-mv mt-8 text-lg"} dangerouslySetInnerHTML={{ __html: renderMarkdown(row.v.bodyMd, { preserveBreaks: row.c.type === "poem" }) }} />
    </article>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Preview {...props} /></Suspense>;
}
