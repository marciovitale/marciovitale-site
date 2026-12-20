import { notFound } from "next/navigation";
import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, CmsHeader, Field, Section, Select } from "@/components/cms/ui";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/site";
import { fulfillmentAction } from "../actions";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await pageUser("commerce:orders");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!o) notFound();
  const [items, logs, res] = await Promise.all([
    db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, id)),
    db.select().from(schema.auditLogs).where(eq(schema.auditLogs.entityId, id)).orderBy(desc(schema.auditLogs.createdAt)),
    db.select().from(schema.reservations).where(eq(schema.reservations.orderId, id)),
  ]);
  return (
    <>
      <CmsHeader title={`Pedido ${o.publicCode}`}>{formatDate(o.createdAt, { dateStyle: "long", timeStyle: "short" })} · <Badge>{o.paymentStatus}</Badge> · {o.fulfillmentStatus}</CmsHeader>
      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="Itens">
          <ul className="text-sm">{items.map((i) => <li key={i.id} className="flex justify-between border-b border-line py-1"><span>{i.titleSnapshot}</span><span>{formatMoney(Number(i.unitPriceMinor), o.currency)}</span></li>)}</ul>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between"><dt>Envio</dt><dd>{formatMoney(Number(o.shippingMinor), o.currency)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatMoney(Number(o.totalMinor), o.currency)}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-muted">Cliente: {o.customerEmail ?? "—"} · Termos {o.termsVersion} · Stripe session {o.stripeCheckoutSessionId ?? "—"} · reserva {res.map((r) => r.state).join(", ") || "—"}</p>
        </Section>
        <Section title="Envio">
          <ActionForm action={fulfillmentAction.bind(null, id)}>
            <Select label="Próximo estado" name="to" options={[["packing", "Embalando"], ["shipped", "Enviado"], ["delivered", "Entregue"], ["returned", "Devolvido"], ["cancelled", "Cancelado"]]} />
            <Field label="Código de rastreio (opcional)" name="tracking" />
            <Button disabled={o.paymentStatus !== "paid"}>Atualizar envio</Button>
          </ActionForm>
        </Section>
      </div>
      <Section title="Histórico (auditoria)">
        <ul className="space-y-1 font-mono text-xs">{logs.map((l) => <li key={l.id}>{formatDate(l.createdAt, { dateStyle: "short", timeStyle: "medium" })} · {l.action} · {JSON.stringify(l.diff)}</li>)}</ul>
      </Section>
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Detail {...props} /></Suspense>;
}
