import type { GatewaySession, PaymentGateway } from "@/modules/commerce/gateway";

/** Gateway falso para testes de contrato; nunca usado em runtime. */
export class FakeGateway implements PaymentGateway {
  sessions = new Map<string, GatewaySession>();
  calls: string[] = [];
  failNextCreate: Error | null = null;
  private n = 0;

  async createCheckoutSession(input: Parameters<PaymentGateway["createCheckoutSession"]>[0]) {
    this.calls.push(`create:${input.idempotencyKey}`);
    if (this.failNextCreate) {
      const e = this.failNextCreate;
      this.failNextCreate = null;
      throw e;
    }
    const existing = [...this.sessions.values()].find((s) => s.orderId === input.orderId);
    if (existing) return existing;
    const total = input.lines.reduce((a, l) => a + l.unitAmountMinor * l.quantity, 0);
    const s: GatewaySession = { id: `cs_test_${++this.n}`, url: `https://checkout.stripe.test/${this.n}`, status: "open", paymentStatus: "unpaid", amountTotal: total, currency: input.currency, paymentIntentId: null, orderId: input.orderId };
    this.sessions.set(s.id, s);
    return s;
  }
  async retrieveSession(id: string) {
    const s = this.sessions.get(id);
    if (!s) throw new Error("no such session");
    return { ...s };
  }
  async expireSession(id: string) {
    const s = this.sessions.get(id)!;
    if (s.status === "open") s.status = "expired";
    return { ...s };
  }
  pay(id: string, overrides: Partial<GatewaySession> = {}) {
    const s = this.sessions.get(id)!;
    Object.assign(s, { status: "complete", paymentStatus: "paid", paymentIntentId: `pi_${id}` }, overrides);
    return s;
  }
}
