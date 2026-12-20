import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { getGateway, getStripe } from "@/modules/commerce/runtime";
import { processPendingWebhooks, recordWebhookEvent } from "@/modules/commerce/service";

/**
 * Verifica a assinatura com o corpo bruto, persiste o evento de forma deduplicada e só
 * então responde 2xx. O processamento é idempotente e também é retomado pelo cron.
 */
export async function POST(req: Request) {
  const cfg = config();
  const stripe = getStripe();
  if (!stripe || !cfg.STRIPE_WEBHOOK_SECRET) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  const raw = await req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, cfg.STRIPE_WEBHOOK_SECRET, 300);
  } catch {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  if (event.livemode !== (cfg.STRIPE_MODE === "live")) return NextResponse.json({ error: "wrong_mode" }, { status: 400 });
  await recordWebhookEvent({ id: event.id, type: event.type, data: { object: event.data.object as unknown as Record<string, unknown> } });
  // Processamento best-effort após persistência; falhas ficam para o cron.
  const gateway = getGateway();
  if (gateway) await processPendingWebhooks(gateway, 5).catch(() => null);
  return NextResponse.json({ received: true });
}
