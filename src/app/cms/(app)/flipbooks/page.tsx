import Link from "next/link";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Flash, Table } from "@/components/cms/ui";
import { hasPendingChanges } from "@/modules/art/flipbooks";

async function List({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await pageUser("art:write");
  const sp = await searchParams;
  const rows = await db
    .select({ f: schema.flipbooks, collection: schema.collections.title, collectionPublic: schema.collections.isPublic })
    .from(schema.flipbooks)
    .innerJoin(schema.collections, eq(schema.collections.id, schema.flipbooks.collectionId))
    .orderBy(asc(schema.collections.sort), asc(schema.flipbooks.sort), asc(schema.flipbooks.createdAt));
  return (
    <>
      <Flash searchParams={sp} />
      {rows.length === 0 && <p className="mb-4 text-sm text-muted">Nenhum flipbook montado ainda.</p>}
      <Table head={["Flipbook", "Coleção", "Páginas", "No site"]}>
        {rows.map(({ f, collection, collectionPublic }) => (
          <tr key={f.id}>
            <td className="px-3 py-2"><Link href={`/cms/flipbooks/${f.id}`} className="text-navy underline">{f.title}</Link></td>
            <td className="px-3 py-2">{collection}</td>
            <td className="px-3 py-2">{f.draftPages.length}</td>
            <td className="space-x-1 px-3 py-2">
              <Badge tone={f.published ? "ok" : "warn"}>{f.published ? "liberado" : "não liberado"}</Badge>
              {hasPendingChanges(f) && <Badge>alterações não liberadas</Badge>}
              {f.published && !collectionPublic && <Badge tone="warn">coleção não pública</Badge>}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export default function Page(props: { searchParams: Promise<Record<string, string>> }) {
  return (
    <>
      <CmsHeader title="Flipbooks" action={{ href: "/cms/flipbooks/novo", label: "Novo flipbook" }}>Monte as páginas e libere cada flipbook quando estiver pronto.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><List {...props} /></Suspense>
    </>
  );
}
