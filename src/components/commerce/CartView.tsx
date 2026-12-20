"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatMoney } from "@/lib/money";

type Line = { skuId: string; title: string; quantity: number; unitPriceMinor: number | null; available: boolean };
type Quote = { quoteId: string; subtotalMinor: number; shippingMinor: number; totalMinor: number; expiresAt: string };

export function CartView({ lines, checkoutEnabled }: { lines: Line[]; checkoutEnabled: boolean }) {
  const router = useRouter();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function remove(skuId: string) {
    await fetch(`/api/v1/cart/items?skuId=${encodeURIComponent(skuId)}`, { method: "DELETE" });
    setQuote(null);
    router.refresh();
  }

  async function getQuote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/v1/checkout/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postalCode: fd.get("postalCode"), country: "BR" }) });
    const body = await res.json().catch(() => null);
    setBusy(false);
    if (res.ok) setQuote(body);
    else setMsg(body?.error?.message ?? "Não foi possível calcular.");
  }

  async function checkout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote) return;
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/checkout/session", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `${quote.quoteId}` },
      body: JSON.stringify({ quoteId: quote.quoteId, email: fd.get("email"), acceptTerms: fd.get("terms") === "on" }),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.checkoutUrl) {
      window.location.assign(body.checkoutUrl);
      return;
    }
    setBusy(false);
    setMsg(body?.error?.message ?? "Não foi possível iniciar o pagamento.");
  }

  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <ul className="divide-y divide-line border-y border-line lg:col-span-7">
        {lines.map((l) => (
          <li key={l.skuId} className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="font-medium">{l.title}</p>
              <p className="text-sm text-muted">{l.available ? `${l.quantity} × ${l.unitPriceMinor != null ? formatMoney(l.unitPriceMinor) : "—"}` : "Indisponível — remova para continuar"}</p>
            </div>
            <button type="button" onClick={() => remove(l.skuId)} className="text-sm text-navy underline">Remover</button>
          </li>
        ))}
      </ul>
      <div className="space-y-6 lg:col-span-5">
        <form onSubmit={getQuote} className="rounded border border-line bg-surface p-5">
          <label htmlFor="cep" className="block text-sm font-medium">CEP de entrega (Brasil)</label>
          <div className="mt-2 flex gap-2">
            <input id="cep" name="postalCode" required inputMode="numeric" pattern="\d{5}-?\d{3}" placeholder="00000-000" className="flex-1 rounded border border-line px-3 py-2" />
            <button type="submit" disabled={busy} className="rounded border border-navy px-4 py-2 text-navy">Calcular total</button>
          </div>
        </form>
        {quote && (
          <form onSubmit={checkout} className="space-y-4 rounded border border-line bg-surface p-5">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(quote.subtotalMinor)}</dd></div>
              <div className="flex justify-between"><dt>Envio</dt><dd>{formatMoney(quote.shippingMinor)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatMoney(quote.totalMinor)}</dd></div>
            </dl>
            <p className="text-xs text-muted">Total válido por 15 minutos. Ao continuar, a obra fica reservada para você durante o pagamento.</p>
            <label className="block text-sm font-medium" htmlFor="buyer-email">E-mail para acompanhamento</label>
            <input id="buyer-email" name="email" type="email" required autoComplete="email" className="w-full rounded border border-line px-3 py-2" />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="terms" required className="mt-1" />
              <span>Li e aceito a <a href="/politica-de-vendas" className="underline" target="_blank">política de vendas</a> e os <a href="/termos" className="underline" target="_blank">termos</a>.</span>
            </label>
            <button type="submit" disabled={busy || !checkoutEnabled} className="w-full rounded bg-navy px-6 py-3 font-medium text-white disabled:opacity-50">
              {checkoutEnabled ? (busy ? "Redirecionando…" : "Ir para pagamento seguro") : "Pagamento online ainda não habilitado"}
            </button>
          </form>
        )}
        <p role="status" aria-live="polite" className="text-sm text-red-700">{msg}</p>
      </div>
    </div>
  );
}
