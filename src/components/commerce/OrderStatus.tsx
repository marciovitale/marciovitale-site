import { EmptyState } from "@/components/ui/States";
import { orderStatusByToken } from "@/modules/commerce/service";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/site";
import { AutoRefresh } from "./AutoRefresh";

const PAYMENT: Record<string, string> = {
  pending: "Aguardando confirmação do pagamento",
  processing: "Pagamento em processamento",
  paid: "Pagamento confirmado",
  failed: "Pagamento não aprovado",
  expired: "Sessão de pagamento expirada",
  partially_refunded: "Parcialmente estornado",
  refunded: "Estornado",
  disputed: "Em contestação",
  manual_review: "Em verificação pela equipe",
};

export async function OrderStatus({ token }: { token: string }) {
  if (!token || token.length > 100) return <EmptyState title="Pedido não encontrado" />;
  const o = await orderStatusByToken(token);
  if (!o) return <EmptyState title="Pedido não encontrado">Verifique o link recebido por e-mail.</EmptyState>;
  const waiting = o.paymentStatus === "pending" || o.paymentStatus === "processing";
  return (
    <div className="max-w-2xl rounded border border-line bg-surface p-6">
      {waiting && <AutoRefresh seconds={5} />}
      <p className="text-sm text-muted">Pedido {o.publicCode} · {formatDate(o.createdAt)}</p>
      <p className="mt-1 font-display text-3xl text-navy" role="status">{PAYMENT[o.paymentStatus] ?? o.paymentStatus}</p>
      <ul className="mt-6 divide-y divide-line border-y border-line text-sm">
        {o.items.map((i, idx) => (
          <li key={idx} className="flex justify-between py-2"><span>{i.title}</span><span>{formatMoney(Number(i.unitPriceMinor), o.currency)}</span></li>
        ))}
      </ul>
      <p className="mt-3 text-right font-semibold">Total {formatMoney(Number(o.totalMinor), o.currency)}</p>
      <p className="mt-6 text-sm text-muted">Guarde este link para acompanhar o pedido. Dúvidas: página de contato.</p>
    </div>
  );
}
