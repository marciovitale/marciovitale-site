import Link from "next/link";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Table } from "@/components/cms/ui";
import { formatDate } from "@/lib/site";

async function List() {
  await pageUser("events:write");
  const rows = await db.select().from(schema.events).orderBy(desc(schema.events.startAt)).limit(200);
  return (
    <Table head={["Evento", "Início", "Status", "Capacidade"]}>
      {rows.map((e) => (
        <tr key={e.id}>
          <td className="px-3 py-2"><Link href={`/cms/eventos/${e.id}`} className="text-navy underline">{e.title}</Link></td>
          <td className="px-3 py-2">{formatDate(e.startAt, { dateStyle: "short", timeStyle: "short", timeZone: e.timezone })}</td>
          <td className="px-3 py-2"><Badge tone={e.status === "published" ? "ok" : "warn"}>{e.status}</Badge></td>
          <td className="px-3 py-2">{e.capacity ?? "ilimitada"}</td>
        </tr>
      ))}
      {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">Nenhum evento.</td></tr>}
    </Table>
  );
}

export default function Page() {
  return <><CmsHeader title="Eventos e convites" action={{ href: "/cms/eventos/novo", label: "Novo evento" }} /><Suspense fallback={<p>Carregando…</p>}><List /></Suspense></>;
}
