import Link from "next/link";
import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { Badge, CmsHeader, Section, Table } from "@/components/cms/ui";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/site";

async function Orders() {
  await pageUser("commerce:orders");
  const [orders, hooks] = await Promise.all([
    db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt)).limit(200),
    db.select().from(schema.webhookEvents).orderBy(desc(schema.webhookEvents.receivedAt)).limit(20),
  ]);
  return (
    <>
      <Table head={["Pedido", "Data", "Pagamento", "Envio", "Total"]}>
        {orders.map((o) => (
          <tr key={o.id}>
            <td className="px-3 py-2"><Link href={`/cms/loja/${o.id}`} className="font-mono text-navy underline">{o.publicCode}</Link></td>
            <td className="px-3 py-2">{formatDate(o.createdAt, { dateStyle: "short", timeStyle: "short" })}</td>
            <td className="px-3 py-2"><Badge tone={o.paymentStatus === "paid" ? "ok" : o.paymentStatus === "manual_review" || o.paymentStatus === "disputed" ? "bad" : "warn"}>{o.paymentStatus}</Badge></td>
            <td className="px-3 py-2">{o.fulfillmentStatus}</td>
            <td className="px-3 py-2">{formatMoney(Number(o.totalMinor), o.currency)}</td>
          </tr>
        ))}
        {orders.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Nenhum pedido.</td></tr>}
      </Table>
      <div className="mt-8">
        <Section title="Webhooks Stripe recentes" description="Eventos verificados e persistidos; processamento idempotente e reprocessado pelo cron.">
          <ul className="space-y-1 font-mono text-xs">
            {hooks.map((h) => <li key={h.id}>{formatDate(h.receivedAt, { dateStyle: "short", timeStyle: "medium" })} · {h.type} · {h.state}{h.lastError && ` · ${h.lastError}`}</li>)}
            {hooks.length === 0 && <li className="font-sans text-muted">Nenhum evento recebido.</li>}
          </ul>
        </Section>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <>
      <CmsHeader title="Loja e pedidos">Estornos são feitos no painel Stripe (P0) e chegam aqui por webhook; a obra não volta ao estoque automaticamente.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><Orders /></Suspense>
    </>
  );
}
