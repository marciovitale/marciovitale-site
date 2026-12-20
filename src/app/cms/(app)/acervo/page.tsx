import Link from "next/link";
import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Table } from "@/components/cms/ui";
import { displayTitle } from "@/modules/art/display";

async function List() {
  await pageUser("art:write");
  const rows = await db.select().from(schema.artworks).orderBy(asc(schema.artworks.inventoryCode)).limit(1000);
  return (
    <Table head={["Inventário", "Título público", "Status", "Direitos", "Pública"]}>
      {rows.map((a) => (
        <tr key={a.id}>
          <td className="px-3 py-2 font-mono text-xs">{a.inventoryCode}</td>
          <td className="px-3 py-2"><Link href={`/cms/acervo/${a.id}`} className="text-navy underline">{displayTitle(a)}</Link></td>
          <td className="px-3 py-2"><Badge tone={a.status === "published" ? "ok" : "warn"}>{a.status}</Badge></td>
          <td className="px-3 py-2"><Badge tone={a.rightsStatus === "cleared" ? "ok" : "warn"}>{a.rightsStatus}</Badge></td>
          <td className="px-3 py-2">{a.isPublic ? "sim" : "não"}</td>
        </tr>
      ))}
      {rows.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Nenhuma obra. Cadastre manualmente ou rode o import (scripts/import-art.ts).</td></tr>}
    </Table>
  );
}

export default function Page() {
  return (
    <>
      <CmsHeader title="Acervo" action={{ href: "/cms/acervo/nova", label: "Cadastrar obra" }}>Visibilidade pública e venda são independentes.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><List /></Suspense>
    </>
  );
}
