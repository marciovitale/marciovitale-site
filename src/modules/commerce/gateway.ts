import Stripe from "stripe";

export type CheckoutLine = { name: string; unitAmountMinor: number; quantity: number };

export type GatewaySession = {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired";
  paymentStatus: "paid" | "unpaid" | "no_payment_required";
  amountTotal: number | null;
  currency: string | null;
  paymentIntentId: string | null;
  orderId: string | null;
};

export interface PaymentGateway {
  createCheckoutSession(input: {
    orderId: string;
    orderCode: string;
    currency: string;
    lines: CheckoutLine[];
    expiresAt: Date;
    successUrl: string;
    cancelUrl: string;
    idempotencyKey: string;
    customerEmail?: string | null;
  }): Promise<GatewaySession>;
  retrieveSession(id: string): Promise<GatewaySession>;
  expireSession(id: string): Promise<GatewaySession>;
}

function map(s: Stripe.Checkout.Session): GatewaySession {
  return {
    id: s.id,
    url: s.url,
    status: (s.status ?? "open") as GatewaySession["status"],
    paymentStatus: s.payment_status as GatewaySession["paymentStatus"],
    amountTotal: s.amount_total,
    currency: s.currency ? s.currency.toUpperCase() : null,
    paymentIntentId: typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null),
    orderId: s.metadata?.order_id ?? s.client_reference_id ?? null,
  };
}

export function stripeClient(secretKey: string) {
  return new Stripe(secretKey, { maxNetworkRetries: 2, timeout: 20_000 });
}

export class StripeGateway implements PaymentGateway {
  constructor(
    private stripe: Stripe,
    private paymentMethodConfiguration?: string,
  ) {}

  async createCheckoutSession(input: Parameters<PaymentGateway["createCheckoutSession"]>[0]) {
    const s = await this.stripe.checkout.sessions.create(
      {
        mode: "payment",
        // P0: apenas métodos síncronos (cartão). Restringir via Payment Method Configuration
        // no painel Stripe e informar o ID em STRIPE_PAYMENT_METHOD_CONFIGURATION (ver ADR-0004).
        payment_method_configuration: this.paymentMethodConfiguration,
        client_reference_id: input.orderId,
        metadata: { order_id: input.orderId, order_code: input.orderCode },
        payment_intent_data: { metadata: { order_id: input.orderId } },
        customer_email: input.customerEmail ?? undefined,
        expires_at: Math.floor(input.expiresAt.getTime() / 1000),
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        line_items: input.lines.map((l) => ({
          quantity: l.quantity,
          price_data: { currency: input.currency.toLowerCase(), unit_amount: l.unitAmountMinor, product_data: { name: l.name } },
        })),
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return map(s);
  }

  async retrieveSession(id: string) {
    return map(await this.stripe.checkout.sessions.retrieve(id));
  }

  async expireSession(id: string) {
    return map(await this.stripe.checkout.sessions.expire(id));
  }
}
