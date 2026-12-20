import Link from "next/link";
import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { CmsHeader, Section } from "@/components/cms/ui";
import { config } from "@/lib/config";

async function count(q: ReturnType<typeof sql>) {
  const r = await db.execute<{ n: number }>(q);
  return Number(r.rows[0]?.n ?? 0);
}

async function Dashboard({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await pageUser();
  const sp = await searchParams;
  const cfg = config();
  const [drafts, review, scheduled, published, artDraft, artPublic, ordersOpen, ordersReview, upcoming, contacts, outboxFailed, webhooksFailed] = await Promise.all([
    count(sql`select count(*) n from contents where status = 'draft'`),
    count(sql`select count(*) n from contents where status in ('in_review','approved')`),
    count(sql`select count(*) n from contents where status = 'scheduled'`),
    count(sql`select count(*) n from contents where status = 'published'`),
    count(sql`select count(*) n from artworks where not is_public`),
    count(sql`select count(*) n from artworks where is_public`),
    count(sql`select count(*) n from orders where payment_status in ('pending','processing')`),
    count(sql`select count(*) n from orders where payment_status = 'manual_review'`),
    count(sql`select count(*) n from events where status = 'published' and start_at >= now()`),
    count(sql`select count(*) n from contact_requests where status = 'new'`),
    count(sql`select count(*) n from outbox where state in ('failed','dead')`),
    count(sql`select count(*) n from webhook_events where state in ('failed','dead')`),
  ]);
  const tiles: [string, number, string, boolean?][] = [
    ["Rascunhos", drafts, "/cms/conteudo?status=draft"],
    ["Em revisão / aprovados", review, "/cms/conteudo?status=in_review"],
    ["Agendados", scheduled, "/cms/conteudo?status=scheduled"],
    ["Publicados", published, "/cms/conteudo?status=published"],
    ["Obras não públicas", artDraft, "/cms/acervo"],
    ["Obras públicas", artPublic, "/cms/acervo"],
    ["Pedidos aguardando pagamento", ordersOpen, "/cms/loja"],
    ["Pedidos em verificação manual", ordersReview, "/cms/loja", ordersReview > 0],
    ["Próximos eventos", upcoming, "/cms/eventos"],
    ["Contatos novos", contacts, "/cms/audiencia"],
    ["Falhas na fila de envio", outboxFailed, "/cms/auditoria", outboxFailed > 0],
    ["Webhooks com falha", webhooksFailed, "/cms/loja", webhooksFailed > 0],
  ];
  return (
    <>
      <CmsHeader title="Painel" />
      {sp.erro === "permissao" && <p className="mb-6 rounded bg-red-50 px-4 py-2 text-sm text-red-800">Você não tem permissão para acessar aquela área.</p>}
      <ul className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([label, n, href, alert]) => (
          <li key={label}>
            <Link href={href} className={`block rounded border p-5 hover:border-navy ${alert ? "border-red-300 bg-red-50" : "border-line bg-surface"}`}>
              <span className="block text-3xl font-semibold tabular-nums text-navy">{n}</span>
              <span className="text-sm text-muted">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Section title="Saúde das integrações" description="Nada é simulado: integrações sem credencial ficam desligadas.">
        <ul className="space-y-1 text-sm">
          <li>Stripe: {cfg.stripeConfigured ? `configurado (modo ${cfg.STRIPE_MODE})` : "não configurado — checkout desabilitado, obras ficam sob consulta"}</li>
          <li>E-mail transacional: {cfg.emailConfigured ? "configurado" : "não configurado — mensagens ficam apenas no log (dev)"}</li>
          <li>Armazenamento de mídia (Vercel Blob): {cfg.BLOB_READ_WRITE_TOKEN ? "configurado" : "não configurado — upload local apenas em desenvolvimento"}</li>
          <li>Redes sociais: operação manual assistida (P0). Conectores OAuth previstos para P1.</li>
        </ul>
      </Section>
    </>
  );
}

export default function Page(props: { searchParams: Promise<{ erro?: string }> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Dashboard {...props} /></Suspense>;
}
