import { Suspense } from "react";
import { desc, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { can } from "@/lib/auth/rbac";
import { CmsHeader, Section, Table } from "@/components/cms/ui";
import { formatDate } from "@/lib/site";

async function Audience() {
  const u = await pageUser("cms:read");
  const showSubs = can(u.roles, "audience:read");
  const showContacts = can(u.roles, "contacts:read");
  const [counts, contacts] = await Promise.all([
    showSubs ? db.execute<{ status: string; n: number }>(sql`select status, count(*)::int n from subscribers group by status`) : Promise.resolve({ rows: [] }),
    showContacts ? db.select().from(schema.contactRequests).orderBy(desc(schema.contactRequests.createdAt)).limit(100) : Promise.resolve([]),
  ]);
  return (
    <>
      {showSubs && (
        <Section title="Newsletter" description="Double opt-in, consentimento versionado e descadastro preservando prova.">
          <ul className="mb-3 flex gap-6 text-sm">{counts.rows.map((r) => <li key={r.status}><strong>{r.n}</strong> {r.status}</li>)}</ul>
          <a href="/api/admin/subscribers.csv" className="text-sm text-navy underline">Exportar CSV</a>
          <p className="mt-2 text-xs text-muted">Envio de campanhas é P1 e exige aprovação explícita de cada disparo.</p>
        </Section>
      )}
      {showContacts && (
        <Section title="Mensagens de contato">
          <Table head={["Data", "Tipo", "Nome", "E-mail", "Assunto", "Mensagem"]}>
            {contacts.map((c) => (
              <tr key={c.id} className="align-top">
                <td className="px-3 py-2 whitespace-nowrap">{formatDate(c.createdAt, { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="px-3 py-2">{c.kind}</td>
                <td className="px-3 py-2">{c.name}</td>
                <td className="px-3 py-2"><a href={`mailto:${c.email}`} className="underline">{c.email}</a></td>
                <td className="px-3 py-2">{c.subject}</td>
                <td className="max-w-md px-3 py-2 whitespace-pre-wrap">{c.message}</td>
              </tr>
            ))}
          </Table>
        </Section>
      )}
    </>
  );
}

export default function Page() {
  return <><CmsHeader title="Audiência" /><Suspense fallback={<p>Carregando…</p>}><Audience /></Suspense></>;
}
