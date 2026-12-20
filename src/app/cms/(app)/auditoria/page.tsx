import { Suspense } from "react";
import { desc, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { CmsHeader, Section, Table } from "@/components/cms/ui";
import { formatDate } from "@/lib/site";

async function Logs() {
  await pageUser("admin:audit");
  const [logs, failed] = await Promise.all([
    db.select().from(schema.auditLogs).orderBy(desc(schema.auditLogs.createdAt)).limit(200),
    db.select().from(schema.outbox).where(inArray(schema.outbox.state, ["failed", "dead"])).orderBy(desc(schema.outbox.updatedAt)).limit(50),
  ]);
  return (
    <>
      {failed.length > 0 && (
        <Section title="Fila de envio com falha" description="Reprocessada automaticamente com backoff; 'dead' exige intervenção.">
          <ul className="space-y-1 font-mono text-xs">{failed.map((f) => <li key={f.id}>{f.topic} · {f.state} · tentativas {f.attempts} · {f.lastError}</li>)}</ul>
        </Section>
      )}
      <Table head={["Quando", "Ação", "Entidade", "Detalhe"]}>
        {logs.map((l) => (
          <tr key={l.id} className="align-top">
            <td className="px-3 py-2 whitespace-nowrap">{formatDate(l.createdAt, { dateStyle: "short", timeStyle: "medium" })}</td>
            <td className="px-3 py-2 font-mono text-xs">{l.action}</td>
            <td className="px-3 py-2 text-xs">{l.entityType} {l.entityId?.slice(0, 8)}</td>
            <td className="max-w-lg truncate px-3 py-2 font-mono text-xs">{l.diff ? JSON.stringify(l.diff) : ""}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

export default function Page() {
  return <><CmsHeader title="Auditoria">Registros com dados sensíveis redigidos.</CmsHeader><Suspense fallback={<p>Carregando…</p>}><Logs /></Suspense></>;
}
