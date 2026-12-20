import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import {
  addToCart,
  CommerceError,
  createQuote,
  expireReservations,
  getOrCreateCart,
  processStripeEvent,
  recordWebhookEvent,
  reserveOrder,
  startCheckout,
} from "@/modules/commerce/service";
import { makeSellableOriginal, resetDb, TEST_SHIPPING } from "../fixtures/db";
import { FakeGateway } from "../fixtures/fake-gateway";

async function quoteFor(skuId: string) {
  const { cartId } = await getOrCreateCart(undefined);
  await addToCart(cartId, skuId, 1);
  const q = await createQuote(cartId, { postalCode: "03100-000", country: "BR" }, TEST_SHIPPING);
  return { cartId, q };
}

describe("commerce: original 1/1", () => {
  beforeEach(resetDb);

  it("100 rodadas de duas compras simultâneas: no máximo uma reserva, a outra 409", async () => {
    for (let round = 0; round < 100; round++) {
      const { sku, unit } = await makeSellableOriginal();
      const a = await quoteFor(sku.id);
      const b = await quoteFor(sku.id);
      const results = await Promise.allSettled([
        reserveOrder(a.q.id, a.cartId, `k-a-${round}`),
        reserveOrder(b.q.id, b.cartId, `k-b-${round}`),
      ]);
      const ok = results.filter((r) => r.status === "fulfilled");
      const conflicts = results.filter((r) => r.status === "rejected" && r.reason instanceof CommerceError && r.reason.code === "conflict");
      expect(ok).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
      expect(u.state).toBe("reserved");
    }
  });

  it("valor vem do servidor: total = preço + frete, e cotação não pode ser reutilizada", async () => {
    const { sku } = await makeSellableOriginal(123_45);
    const { cartId, q } = await quoteFor(sku.id);
    expect(Number(q.totalMinor)).toBe(123_45 + 5_000);
    const r1 = await reserveOrder(q.id, cartId, "k1");
    expect(Number(r1.order.totalMinor)).toBe(Number(q.totalMinor));
    const replay = await reserveOrder(q.id, cartId, "k1");
    expect(replay.replay).toBe(true);
    await expect(reserveOrder(q.id, cartId, "k2")).rejects.toMatchObject({ code: "quote_used" });
  });

  it("obra sem venda aprovada não entra no carrinho", async () => {
    const { sku } = await makeSellableOriginal();
    await db.update(schema.skus).set({ saleApproved: false }).where(eq(schema.skus.id, sku.id));
    const { cartId } = await getOrCreateCart(undefined);
    await expect(addToCart(cartId, sku.id, 1)).rejects.toMatchObject({ code: "not_for_sale" });
  });

  it("sem frete configurado a cotação é recusada (sem frete surpresa)", async () => {
    const { sku } = await makeSellableOriginal();
    const { cartId } = await getOrCreateCart(undefined);
    await addToCart(cartId, sku.id, 1);
    await expect(createQuote(cartId, { postalCode: "1", country: "BR" }, null)).rejects.toMatchObject({ code: "shipping_not_configured" });
  });

  it("webhook pago converte uma única vez, mesmo repetido e fora de ordem", async () => {
    const gw = new FakeGateway();
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order, token } = await reserveOrder(q.id, cartId, "k-pay", "comprador@example.test");
    const session = await startCheckout(gw, order.id, "http://localhost:3000", token!);
    gw.pay(session.id);

    const completed = { id: "evt_1", type: "checkout.session.completed", data: { object: { id: session.id } } };
    const expired = { id: "evt_2", type: "checkout.session.expired", data: { object: { id: session.id } } };
    expect(await recordWebhookEvent(completed)).toBe(true);
    expect(await recordWebhookEvent(completed)).toBe(false); // dedupe

    // ordem invertida: expired chega antes, mas a sessão está paga → converte
    await processStripeEvent(gw, expired);
    await processStripeEvent(gw, completed);
    await processStripeEvent(gw, completed);

    const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, order.id));
    expect(o.paymentStatus).toBe("paid");
    const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
    expect(u.state).toBe("sold");
    const pays = await db.select().from(schema.payments).where(eq(schema.payments.orderId, order.id));
    expect(pays).toHaveLength(1);
    const mails = await db.select().from(schema.outbox).where(eq(schema.outbox.topic, "email.order_paid"));
    expect(mails).toHaveLength(1);
  });

  it("valor divergente vai para manual_review e não libera a obra", async () => {
    const gw = new FakeGateway();
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order, token } = await reserveOrder(q.id, cartId, "k-mismatch");
    const session = await startCheckout(gw, order.id, "http://x", token!);
    gw.pay(session.id, { amountTotal: 1 });
    await processStripeEvent(gw, { id: "evt_m", type: "checkout.session.completed", data: { object: { id: session.id } } });
    const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, order.id));
    expect(o.paymentStatus).toBe("manual_review");
    const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
    expect(u.state).toBe("reserved");
  });

  it("reserva vencida: sessão aberta é expirada no provedor e só então a obra volta", async () => {
    const gw = new FakeGateway();
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order, token } = await reserveOrder(q.id, cartId, "k-exp");
    await startCheckout(gw, order.id, "http://x", token!);
    const out = await expireReservations(gw, new Date(Date.now() + 3600_000));
    expect(out[0].action).toBe("released");
    const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
    expect(u.state).toBe("available");
  });

  it("reserva vencida com pagamento confirmado converte em vez de liberar", async () => {
    const gw = new FakeGateway();
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order, token } = await reserveOrder(q.id, cartId, "k-late");
    const s = await startCheckout(gw, order.id, "http://x", token!);
    gw.pay(s.id);
    const out = await expireReservations(gw, new Date(Date.now() + 3600_000));
    expect(out[0].action).toBe("converted");
    const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
    expect(u.state).toBe("sold");
  });

  it("falha ambígua ao criar sessão mantém a reserva e agenda reconciliação", async () => {
    const gw = new FakeGateway();
    gw.failNextCreate = new Error("timeout");
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order, token } = await reserveOrder(q.id, cartId, "k-amb");
    await expect(startCheckout(gw, order.id, "http://x", token!)).rejects.toThrow("timeout");
    const [u] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.id, unit.id));
    expect(u.state).toBe("reserved");
    const out = await expireReservations(gw, new Date(Date.now() + 3600_000));
    expect(out[0].action).toBe("investigate");
  });

  it("banco impede segundo hold ativo na mesma unidade e pedidos não podem ser apagados", async () => {
    const { sku, unit } = await makeSellableOriginal();
    const { cartId, q } = await quoteFor(sku.id);
    const { order } = await reserveOrder(q.id, cartId, "k-db");
    const [r2] = await db.insert(schema.reservations).values({ orderId: order.id, expiresAt: new Date() }).returning();
    await expect(db.insert(schema.reservationUnits).values({ reservationId: r2.id, unitId: unit.id })).rejects.toThrow();
    await expect(db.delete(schema.orders).where(eq(schema.orders.id, order.id))).rejects.toThrow();
    await expect(db.insert(schema.inventoryUnits).values({ skuId: sku.id, artworkId: unit.artworkId })).rejects.toThrow();
  });
});
