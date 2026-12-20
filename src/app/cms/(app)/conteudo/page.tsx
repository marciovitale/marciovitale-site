import Link from "next/link";
import { Suspense } from "react";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Table } from "@/components/cms/ui";
import { CONTENT_TYPE_LABEL, verticalByKey, type ContentType } from "@/modules/content/verticals";
import { formatDate } from "@/lib/site";

const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", in_review: "Em revisão", approved: "Aprovado", scheduled: "Agendado", published: "Publicado", archived: "Arquivado" };

async function List({ searchParams }: { searchParams: Promise<{ status?: string; vertical?: string }> }) {
  await pageUser("content:write");
  const sp = await searchParams;
  const conds = [];
  if (sp.status && STATUS_LABEL[sp.status]) conds.push(eq(schema.contents.status, sp.status as never));
  if (sp.vertical) conds.push(eq(schema.contents.vertical, sp.vertical as never));
  const rows = await db
    .select({ c: schema.contents, title: schema.contentVersions.title })
    .from(schema.contents)
    .leftJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.draftVersionId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.contents.updatedAt))
    .limit(300);
  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Filtrar por status">
        <Link href="/cms/conteudo" className="underline">Todos</Link>
        {Object.entries(STATUS_LABEL).map(([k, l]) => <Link key={k} href={`/cms/conteudo?status=${k}`} className="underline">{l}</Link>)}
      </nav>
      <Table head={["Título", "Tipo", "Seção", "Status", "Atualizado"]}>
        {rows.map(({ c, title }) => (
          <tr key={c.id}>
            <td className="px-3 py-2"><Link href={`/cms/conteudo/${c.id}`} className="text-navy underline">{title ?? c.slug}</Link></td>
            <td className="px-3 py-2">{CONTENT_TYPE_LABEL[c.type as ContentType]}</td>
            <td className="px-3 py-2">{verticalByKey(c.vertical)?.title ?? "Institucional"}</td>
            <td className="px-3 py-2"><Badge tone={c.status === "published" ? "ok" : c.status === "archived" ? "neutral" : "warn"}>{STATUS_LABEL[c.status]}</Badge></td>
            <td className="px-3 py-2">{formatDate(c.updatedAt, { dateStyle: "short", timeStyle: "short" })}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Nenhum conteúdo.</td></tr>}
      </Table>
    </>
  );
}

export default function Page(props: { searchParams: Promise<{ status?: string; vertical?: string }> }) {
  return (
    <>
      <CmsHeader title="Conteúdo" action={{ href: "/cms/conteudo/novo", label: "Novo conteúdo" }}>Fluxo: rascunho → revisão → aprovado → agendado/publicado → arquivado.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><List {...props} /></Suspense>
    </>
  );
}
