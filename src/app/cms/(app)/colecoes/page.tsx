import Link from "next/link";
import { Suspense } from "react";
import { asc, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Table } from "@/components/cms/ui";

async function List() {
  await pageUser("art:write");
  const rows = await db
    .select({ c: schema.collections, n: sql<number>`(select count(*)::int from collection_artworks ca where ca.collection_id = ${schema.collections.id})` })
    .from(schema.collections)
    .orderBy(asc(schema.collections.sort));
  return (
    <Table head={["Código", "Coleção", "Obras", "Pública"]}>
      {rows.map(({ c, n }) => (
        <tr key={c.id}>
          <td className="px-3 py-2 font-mono text-xs">{c.code}</td>
          <td className="px-3 py-2"><Link href={`/cms/colecoes/${c.id}`} className="text-navy underline">{c.title}</Link></td>
          <td className="px-3 py-2">{n}</td>
          <td className="px-3 py-2"><Badge tone={c.isPublic ? "ok" : "warn"}>{c.isPublic ? "sim" : "não"}</Badge></td>
        </tr>
      ))}
    </Table>
  );
}

export default function Page() {
  return (
    <>
      <CmsHeader title="Coleções" action={{ href: "/cms/colecoes/nova", label: "Nova coleção" }} />
      <Suspense fallback={<p>Carregando…</p>}><List /></Suspense>
    </>
  );
}
