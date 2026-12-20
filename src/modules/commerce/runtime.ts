import "server-only";
import { config } from "@/lib/config";
import { StripeGateway, stripeClient, type PaymentGateway } from "./gateway";

let gw: PaymentGateway | null | undefined;

/** Gateway real somente com chaves configuradas; senão null (checkout desabilitado, sem simulação). */
export function getGateway(): PaymentGateway | null {
  if (gw !== undefined) return gw;
  const cfg = config();
  gw = cfg.STRIPE_SECRET_KEY ? new StripeGateway(stripeClient(cfg.STRIPE_SECRET_KEY), process.env.STRIPE_PAYMENT_METHOD_CONFIGURATION || undefined) : null;
  return gw;
}

export function getStripe() {
  const cfg = config();
  return cfg.STRIPE_SECRET_KEY ? stripeClient(cfg.STRIPE_SECRET_KEY) : null;
}
