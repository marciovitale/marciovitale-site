import "server-only";
import { and, asc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { db, schema, type Tx } from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { assertMinor, multiplyMinor, orderTotal, sumMinor } from "@/lib/money";
import { audit } from "@/lib/audit";
import type { GatewaySession, PaymentGateway } from "./gateway";

export const TERMS_VERSION = "2026-12-draft";
export const CART_TTL_MS = 7 * 24 * 3600 * 1000;
export const QUOTE_TTL_MS = 15 * 60 * 1000;
/** Stripe aceita expires_at entre 30 min e 24 h. Reserva fica 5 min além da sessão. */
export const CHECKOUT_SESSION_TTL_MS = 30 * 60 * 1000 + 60 * 1000;
export const RESERVATION_GRACE_MS = 5 * 60 * 1000;

export class CommerceError extends Error {
  constructor(
    public code: "sku_unavailable" | "not_for_sale" | "quote_expired" | "quote_used" | "conflict" | "shipping_not_configured" | "cart_empty" | "not_found" | "checkout_disabled",
    message: string,
  ) {
    super(message);
  }
}

/* --------------------------------------------------------------- carrinho */
export async function getOrCreateCart(token: string | undefined): Promise<{ cartId: string; token: string }> {
  if (token) {
    const [c] = await db
      .select()
      .from(schema.carts)
      .where(and(eq(schema.carts.tokenHash, hashToken(token)), gt(schema.carts.expiresAt, new Date())));
    if (c) return { cartId: c.id, token };
  }
  const fresh = randomToken();
  const [c] = await db
    .insert(schema.carts)
    .values({ tokenHash: hashToken(fresh), expiresAt: new Date(Date.now() + CART_TTL_MS) })
    .returning();
  return { cartId: c.id, token: fresh };
}

export async function findCart(token: string | undefined) {
  if (!token) return null;
  const [c] = await db
    .select()
    .from(schema.carts)
    .where(and(eq(schema.carts.tokenHash, hashToken(token)), gt(schema.carts.expiresAt, new Date())));
  return c ?? null;
}

type SellableSku = { id: string; title: string; kind: string; priceMinor: number; currency: string; availableUnits: number };

async function loadSellable(runner: typeof db | Tx, skuIds: string[]): Promise<Map<string, SellableSku>> {
  if (skuIds.length === 0) return new Map();
  const rows = await runner
    .select({
      id: schema.skus.id,
      title: schema.skus.title,
      kind: schema.skus.kind,
      priceMinor: schema.skuPrices.amountMinor,
      currency: schema.skuPrices.currency,
      artworkPublic: sql<boolean>`coalesce((select a.is_public from artworks a where a.id = ${schema.skus.artworkId}), true)`,
      availableUnits: sql<number>`(select count(*)::int from inventory_units u where u.sku_id = ${schema.skus.id} and u.state = 'available')`,
    })
    .from(schema.skus)
    .innerJoin(schema.skuPrices, and(eq(schema.skuPrices.skuId, schema.skus.id), eq(schema.skuPrices.active, true), eq(schema.skuPrices.currency, "BRL")))
    .where(and(inArray(schema.skus.id, skuIds), eq(schema.skus.active, true), eq(schema.skus.saleApproved, true), eq(schema.skus.inquiryOnly, false)));
  return new Map(rows.filter((r) => r.artworkPublic).map((r) => [r.id, { ...r, priceMinor: Number(r.priceMinor), availableUnits: Number(r.availableUnits) }]));
}

export async function addToCart(cartId: string, skuId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new CommerceError("conflict", "quantidade inválida");
  const sellable = (await loadSellable(db, [skuId])).get(skuId);
  if (!sellable) throw new CommerceError("not_for_sale", "Este item não está à venda.");
  const qty = sellable.kind === "original" ? 1 : quantity;
  if (sellable.availableUnits < qty) throw new CommerceError("sku_unavailable", "Item indisponível no momento.");
  await db
    .insert(schema.cartItems)
    .values({ cartId, skuId, quantity: qty })
    .onConflictDoUpdate({ target: [schema.cartItems.cartId, schema.cartItems.skuId], set: { quantity: qty } });
}

export async function removeFromCart(cartId: string, skuId: string) {
  await db.delete(schema.cartItems).where(and(eq(schema.cartItems.cartId, cartId), eq(schema.cartItems.skuId, skuId)));
}

export async function cartLines(cartId: string) {
  const items = await db.select().from(schema.cartItems).where(eq(schema.cartItems.cartId, cartId));
  const sellable = await loadSellable(db, items.map((i) => i.skuId));
  return items.map((i) => {
    const s = sellable.get(i.skuId);
    return { skuId: i.skuId, quantity: i.quantity, title: s?.title ?? "Item indisponível", unitPriceMinor: s?.priceMinor ?? null, available: Boolean(s && s.availableUnits >= i.quantity) };
  });
}

/* ------------------------------------------------------------------ frete */
export type ShippingTable = { currency: "BRL"; flatMinor: number; freeAboveMinor?: number; countries: string[] } | null;

export function computeShipping(table: ShippingTable, subtotal: number, country: string, allDigital: boolean): number {
  if (allDigital) return 0;
  if (!table) throw new CommerceError("shipping_not_configured", "Frete ainda não configurado. Use a consulta para esta obra.");
  if (!table.countries.includes(country)) throw new CommerceError("shipping_not_configured", "Entrega indisponível para este destino.");
  if (table.freeAboveMinor != null && subtotal >= table.freeAboveMinor) return 0;
  return assertMinor(table.flatMinor, "frete");
}

/* ---------------------------------------------------------------- cotação */
export async function createQuote(cartId: string, input: { postalCode: string; country: string }, shipping: ShippingTable) {
  const items = await db.select().from(schema.cartItems).where(eq(schema.cartItems.cartId, cartId));
  if (items.length === 0) throw new CommerceError("cart_empty", "Carrinho vazio.");
  const sellable = await loadSellable(db, items.map((i) => i.skuId));
  const lines = items.map((i) => {
    const s = sellable.get(i.skuId);
    if (!s) throw new CommerceError("not_for_sale", "Um item do carrinho não está mais à venda.");
    if (s.availableUnits < i.quantity) throw new CommerceError("sku_unavailable", `"${s.title}" está indisponível.`);
    return { skuId: s.id, title: s.title, kind: s.kind, quantity: i.quantity, unitPriceMinor: s.priceMinor, lineMinor: multiplyMinor(s.priceMinor, i.quantity) };
  });
  const subtotal = sumMinor(lines.map((l) => l.lineMinor));
  const allDigital = lines.every((l) => l.kind === "digital_original");
  const shippingMinor = computeShipping(shipping, subtotal, input.country, allDigital);
  const total = orderTotal({ subtotal, shipping: shippingMinor, tax: 0, discount: 0 });
  const [q] = await db
    .insert(schema.quotes)
    .values({
      cartId,
      currency: "BRL",
      lines,
      subtotalMinor: subtotal,
      shippingMinor,
      taxMinor: 0,
      discountMinor: 0,
      totalMinor: total,
      postalCode: input.postalCode,
      country: input.country,
      expiresAt: new Date(Date.now() + QUOTE_TTL_MS),
    })
    .returning();
  return q;
}

type QuoteLine = { skuId: string; title: string; quantity: number; unitPriceMinor: number };

/* ---------------------------------------------------- reserva + pedido */
/**
 * Transação curta: trava a cotação, reivindica unidades exatas com FOR UPDATE SKIP LOCKED
 * em ordem estável, cria pedido + reserva. Disputa → CommerceError("conflict") (HTTP 409).
 * Nenhuma chamada externa acontece dentro da transação.
 */
export async function reserveOrder(quoteId: string, cartId: string, idempotencyKey: string, customerEmail?: string | null) {
  // Repetição com a mesma chave devolve o mesmo pedido.
  const [existing] = await db.select().from(schema.orders).where(eq(schema.orders.idempotencyKey, idempotencyKey));
  if (existing) return { order: existing, token: null as string | null, replay: true };

  return db.transaction(async (tx) => {
    const [quote] = await tx
      .select()
      .from(schema.quotes)
      .where(and(eq(schema.quotes.id, quoteId), eq(schema.quotes.cartId, cartId)))
      .for("update");
    if (!quote) throw new CommerceError("not_found", "Cotação não encontrada.");
    if (quote.usedAt) throw new CommerceError("quote_used", "Cotação já utilizada.");
    if (quote.expiresAt.getTime() < Date.now()) throw new CommerceError("quote_expired", "Cotação expirada. Recalcule o total.");

    const lines = (quote.lines as QuoteLine[]).slice().sort((a, b) => a.skuId.localeCompare(b.skuId));
    // Revalida preço vigente dentro da transação: se mudou, a cotação não vale.
    const sellable = await loadSellable(tx, lines.map((l) => l.skuId));
    for (const l of lines) {
      const s = sellable.get(l.skuId);
      if (!s || s.priceMinor !== l.unitPriceMinor) throw new CommerceError("quote_expired", "Preço ou disponibilidade mudou. Recalcule o total.");
    }

    const claimed: { skuId: string; unitId: string }[] = [];
    for (const l of lines) {
      const units = await tx
        .select({ id: schema.inventoryUnits.id })
        .from(schema.inventoryUnits)
        .where(and(eq(schema.inventoryUnits.skuId, l.skuId), eq(schema.inventoryUnits.state, "available")))
        .orderBy(asc(schema.inventoryUnits.serialNo), asc(schema.inventoryUnits.id))
        .limit(l.quantity)
        .for("update", { skipLocked: true });
      if (units.length < l.quantity) throw new CommerceError("conflict", `"${l.title}" acabou de ser reservada por outra pessoa.`);
      units.forEach((u) => claimed.push({ skuId: l.skuId, unitId: u.id }));
    }

    const token = randomToken();
    const publicCode = `MV-${new Date().getUTCFullYear()}-${randomToken(5).replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase()}`;
    const [order] = await tx
      .insert(schema.orders)
      .values({
        publicCode,
        tokenHash: hashToken(token),
        quoteId: quote.id,
        idempotencyKey,
        currency: quote.currency,
        subtotalMinor: quote.subtotalMinor,
        shippingMinor: quote.shippingMinor,
        taxMinor: quote.taxMinor,
        discountMinor: quote.discountMinor,
        totalMinor: quote.totalMinor,
        termsVersion: TERMS_VERSION,
        customerEmail: customerEmail ?? null,
      })
      .returning();

    for (const l of lines) {
      const unitsForSku = claimed.filter((c) => c.skuId === l.skuId);
      for (const u of unitsForSku) {
        await tx.insert(schema.orderItems).values({ orderId: order.id, skuId: l.skuId, unitId: u.unitId, titleSnapshot: l.title, unitPriceMinor: l.unitPriceMinor, quantity: 1 });
      }
    }

    const [reservation] = await tx
      .insert(schema.reservations)
      .values({ orderId: order.id, expiresAt: new Date(Date.now() + CHECKOUT_SESSION_TTL_MS + RESERVATION_GRACE_MS) })
      .returning();
    // O índice único parcial reservation_unit_active_uq é a última linha de defesa contra hold duplo.
    await tx.insert(schema.reservationUnits).values(claimed.map((c) => ({ reservationId: reservation.id, unitId: c.unitId })));
    await tx
      .update(schema.inventoryUnits)
      .set({ state: "reserved", activeReservationId: reservation.id, updatedAt: new Date() })
      .where(inArray(schema.inventoryUnits.id, claimed.map((c) => c.unitId)));
    await tx.update(schema.quotes).set({ usedAt: new Date() }).where(eq(schema.quotes.id, quote.id));
    await audit({ action: "order.reserved", entityType: "order", entityId: order.id, diff: { units: claimed.length } }, tx);
    return { order, token, replay: false };
  });
}

/**
 * Cria a Checkout Session depois do commit da reserva. Timeout/erro ambíguo NÃO libera o estoque:
 * agenda reconciliação usando a mesma idempotency key.
 */
export async function startCheckout(gateway: PaymentGateway, orderId: string, appUrl: string, orderToken: string) {
  const [order] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
  if (!order) throw new CommerceError("not_found", "Pedido não encontrado.");
  if (order.stripeCheckoutSessionId) {
    const existing = await gateway.retrieveSession(order.stripeCheckoutSessionId);
    return existing;
  }
  const items = await db.select().from(schema.orderItems).where(eq(schema.orderItems.orderId, orderId));
  const lines = items.map((i) => ({ name: i.titleSnapshot, unitAmountMinor: Number(i.unitPriceMinor), quantity: i.quantity }));
  if (order.shippingMinor > 0) lines.push({ name: "Envio (Brasil)", unitAmountMinor: Number(order.shippingMinor), quantity: 1 });
  const idempotencyKey = `checkout-session:${order.id}`;
  try {
    const session = await gateway.createCheckoutSession({
      orderId: order.id,
      orderCode: order.publicCode,
      currency: order.currency,
      lines,
      expiresAt: new Date(order.createdAt.getTime() + CHECKOUT_SESSION_TTL_MS - 60 * 1000),
      successUrl: `${appUrl}/checkout/retorno?pedido=${encodeURIComponent(orderToken)}`,
      cancelUrl: `${appUrl}/carrinho?cancelado=1`,
      idempotencyKey,
      customerEmail: order.customerEmail,
    });
    await db
      .update(schema.orders)
      .set({ stripeCheckoutSessionId: session.id, updatedAt: new Date() })
      .where(and(eq(schema.orders.id, order.id), isNull(schema.orders.stripeCheckoutSessionId)));
    return session;
  } catch (err) {
    await db
      .insert(schema.outbox)
      .values({ topic: "checkout.reconcile", payload: { orderId: order.id }, dedupeKey: `checkout.reconcile:${order.id}`, runAfter: new Date(Date.now() + 60_000) })
      .onConflictDoNothing();
    throw err;
  }
}

/* ---------------------------------------------------------- webhooks */
export type StripeEventLike = { id: string; type: string; data: { object: Record<string, unknown> } };

/** Persiste o evento de forma durável e deduplicada. Retorna false se já existia. */
export async function recordWebhookEvent(event: StripeEventLike): Promise<boolean> {
  const res = await db
    .insert(schema.webhookEvents)
    .values({ provider: "stripe", eventId: event.id, type: event.type, payload: event as unknown as Record<string, unknown> })
    .onConflictDoNothing()
    .returning({ id: schema.webhookEvents.id });
  return res.length > 0;
}

async function lockOrder(tx: Tx, orderId: string) {
  const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for("update");
  return o ?? null;
}

async function activeReservation(tx: Tx, orderId: string) {
  const [r] = await tx.select().from(schema.reservations).where(eq(schema.reservations.orderId, orderId)).for("update");
  return r ?? null;
}

async function releaseReservationTx(tx: Tx, reservationId: string, reason: string) {
  const units = await tx
    .select({ unitId: schema.reservationUnits.unitId })
    .from(schema.reservationUnits)
    .where(and(eq(schema.reservationUnits.reservationId, reservationId), eq(schema.reservationUnits.held, true)));
  const ids = units.map((u) => u.unitId);
  if (ids.length) {
    await tx
      .update(schema.inventoryUnits)
      .set({ state: "available", activeReservationId: null, updatedAt: new Date() })
      .where(and(inArray(schema.inventoryUnits.id, ids), eq(schema.inventoryUnits.state, "reserved"), eq(schema.inventoryUnits.activeReservationId, reservationId)));
    await tx.update(schema.reservationUnits).set({ held: false }).where(eq(schema.reservationUnits.reservationId, reservationId));
  }
  await tx.update(schema.reservations).set({ state: "released", updatedAt: new Date() }).where(eq(schema.reservations.id, reservationId));
  await audit({ action: "reservation.released", entityType: "reservation", entityId: reservationId, diff: { reason, units: ids.length } }, tx);
}

/**
 * Converte pedido em pago num único commit, após validar valores com o pedido.
 * Repetição ou ordem invertida não duplicam venda nem fulfillment.
 */
export async function markOrderPaid(session: GatewaySession, eventId: string) {
  if (!session.orderId) throw new Error("sessão sem order_id");
  return db.transaction(async (tx) => {
    const order = await lockOrder(tx, session.orderId!);
    if (!order) throw new Error("pedido não encontrado");
    if (order.paymentStatus === "paid" || order.paymentStatus === "refunded" || order.paymentStatus === "partially_refunded" || order.paymentStatus === "disputed") {
      return { outcome: "noop" as const };
    }
    const amountOk = session.amountTotal === Number(order.totalMinor) && session.currency === order.currency;
    const sessionOk = !order.stripeCheckoutSessionId || order.stripeCheckoutSessionId === session.id;
    const reservation = await activeReservation(tx, order.id);
    if (!amountOk || !sessionOk || !reservation || (reservation.state !== "held" && reservation.state !== "investigate")) {
      await tx.update(schema.orders).set({ paymentStatus: "manual_review", updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
      if (reservation && reservation.state === "held") {
        await tx.update(schema.reservations).set({ state: "investigate", updatedAt: new Date() }).where(eq(schema.reservations.id, reservation.id));
      }
      await audit({ action: "order.manual_review", entityType: "order", entityId: order.id, diff: { amountOk, sessionOk, reservationState: reservation?.state ?? null, eventId } }, tx);
      return { outcome: "manual_review" as const };
    }
    const units = await tx
      .select({ unitId: schema.reservationUnits.unitId })
      .from(schema.reservationUnits)
      .where(and(eq(schema.reservationUnits.reservationId, reservation.id), eq(schema.reservationUnits.held, true)));
    const unitIds = units.map((u) => u.unitId);
    await tx
      .update(schema.inventoryUnits)
      .set({ state: "sold", activeReservationId: null, updatedAt: new Date() })
      .where(inArray(schema.inventoryUnits.id, unitIds));
    await tx.update(schema.reservationUnits).set({ held: false }).where(eq(schema.reservationUnits.reservationId, reservation.id));
    await tx.update(schema.reservations).set({ state: "converted", updatedAt: new Date() }).where(eq(schema.reservations.id, reservation.id));
    await tx
      .update(schema.orders)
      .set({ paymentStatus: "paid", stripeCheckoutSessionId: session.id, stripePaymentIntentId: session.paymentIntentId, updatedAt: new Date() })
      .where(eq(schema.orders.id, order.id));
    if (session.paymentIntentId) {
      await tx
        .insert(schema.payments)
        .values({ orderId: order.id, providerPaymentId: session.paymentIntentId, amountMinor: Number(order.totalMinor), currency: order.currency, status: "succeeded" })
        .onConflictDoNothing();
    }
    if (order.customerEmail) {
      await tx
        .insert(schema.outbox)
        .values({ topic: "email.order_paid", payload: { orderId: order.id }, dedupeKey: `email.order_paid:${order.id}` })
        .onConflictDoNothing();
    }
    await audit({ action: "order.paid", entityType: "order", entityId: order.id, diff: { eventId, units: unitIds.length } }, tx);
    return { outcome: "paid" as const };
  });
}

export async function markOrderPaymentState(orderId: string, state: "processing" | "failed" | "expired", eventId: string) {
  return db.transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    if (!order) return { outcome: "missing" as const };
    if (order.paymentStatus === "paid" || order.paymentStatus === "manual_review" || order.paymentStatus === "refunded" || order.paymentStatus === "partially_refunded") {
      return { outcome: "noop" as const };
    }
    if (state === "processing") {
      await tx.update(schema.orders).set({ paymentStatus: "processing", updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
      return { outcome: "processing" as const };
    }
    const reservation = await activeReservation(tx, order.id);
    if (reservation && reservation.state === "held") await releaseReservationTx(tx, reservation.id, `${state}:${eventId}`);
    await tx.update(schema.orders).set({ paymentStatus: state, updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
    return { outcome: state };
  });
}

export async function markRefund(paymentIntentId: string, amountRefunded: number, eventId: string) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.stripePaymentIntentId, paymentIntentId)).for("update");
    if (!order) return { outcome: "missing" as const };
    const status = amountRefunded >= Number(order.totalMinor) ? "refunded" : "partially_refunded";
    // Estorno não devolve obra ao estoque: reposição é ação manual após inspeção física.
    await tx.update(schema.orders).set({ paymentStatus: status, updatedAt: new Date() }).where(eq(schema.orders.id, order.id));
    await audit({ action: `order.${status}`, entityType: "order", entityId: order.id, diff: { eventId, amountRefunded } }, tx);
    return { outcome: status };
  });
}

export async function markDispute(paymentIntentId: string, eventId: string) {
  const res = await db
    .update(schema.orders)
    .set({ paymentStatus: "disputed", updatedAt: new Date() })
    .where(eq(schema.orders.stripePaymentIntentId, paymentIntentId))
    .returning({ id: schema.orders.id });
  if (res[0]) await audit({ action: "order.disputed", entityType: "order", entityId: res[0].id, diff: { eventId } });
  return { outcome: res[0] ? ("disputed" as const) : ("missing" as const) };
}

/** Processa um evento Stripe já persistido, consultando a API quando necessário. */
export async function processStripeEvent(gateway: PaymentGateway, event: StripeEventLike) {
  const obj = event.data.object;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = await gateway.retrieveSession(String(obj.id));
      if (session.paymentStatus === "paid") return markOrderPaid(session, event.id);
      if (session.orderId) return markOrderPaymentState(session.orderId, "processing", event.id);
      return { outcome: "ignored" as const };
    }
    case "checkout.session.async_payment_failed": {
      const session = await gateway.retrieveSession(String(obj.id));
      return session.orderId ? markOrderPaymentState(session.orderId, "failed", event.id) : { outcome: "ignored" as const };
    }
    case "checkout.session.expired": {
      const session = await gateway.retrieveSession(String(obj.id));
      if (session.paymentStatus === "paid") return markOrderPaid(session, event.id);
      return session.orderId ? markOrderPaymentState(session.orderId, "expired", event.id) : { outcome: "ignored" as const };
    }
    case "charge.refunded": {
      const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : null;
      return pi ? markRefund(pi, Number(obj.amount_refunded ?? 0), event.id) : { outcome: "ignored" as const };
    }
    case "charge.dispute.created": {
      const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : null;
      return pi ? markDispute(pi, event.id) : { outcome: "ignored" as const };
    }
    default:
      return { outcome: "ignored" as const };
  }
}

export async function processPendingWebhooks(gateway: PaymentGateway, limit = 20) {
  const pending = await db
    .select()
    .from(schema.webhookEvents)
    .where(and(eq(schema.webhookEvents.provider, "stripe"), inArray(schema.webhookEvents.state, ["pending", "failed"]), lte(schema.webhookEvents.attempts, 8)))
    .orderBy(asc(schema.webhookEvents.receivedAt))
    .limit(limit);
  const results: { eventId: string; outcome: string }[] = [];
  for (const row of pending) {
    try {
      const r = await processStripeEvent(gateway, row.payload as unknown as StripeEventLike);
      await db.update(schema.webhookEvents).set({ state: "done", processedAt: new Date(), attempts: row.attempts + 1, lastError: null }).where(eq(schema.webhookEvents.id, row.id));
      results.push({ eventId: row.eventId, outcome: r.outcome });
    } catch (err) {
      const attempts = row.attempts + 1;
      await db
        .update(schema.webhookEvents)
        .set({ state: attempts >= 8 ? "dead" : "failed", attempts, lastError: err instanceof Error ? err.message.slice(0, 500) : "erro" })
        .where(eq(schema.webhookEvents.id, row.id));
      results.push({ eventId: row.eventId, outcome: "error" });
    }
  }
  return results;
}

/**
 * Expira reservas vencidas só depois de confirmar a situação definitiva no Stripe.
 * Sessão aberta → pede expiração; paga → converte; incerta → investigate.
 */
export async function expireReservations(gateway: PaymentGateway | null, now = new Date()) {
  const due = await db
    .select({ id: schema.reservations.id, orderId: schema.reservations.orderId, sessionId: schema.orders.stripeCheckoutSessionId, createdAt: schema.orders.createdAt })
    .from(schema.reservations)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.reservations.orderId))
    .where(and(eq(schema.reservations.state, "held"), lte(schema.reservations.expiresAt, now)))
    .limit(50);
  const out: { reservationId: string; action: string }[] = [];
  for (const r of due) {
    try {
      if (!r.sessionId) {
        const pendingReconcile = await db.select({ id: schema.outbox.id }).from(schema.outbox).where(and(eq(schema.outbox.dedupeKey, `checkout.reconcile:${r.orderId}`), inArray(schema.outbox.state, ["pending", "running", "failed"])));
        if (pendingReconcile.length) {
          await db.update(schema.reservations).set({ state: "investigate" }).where(eq(schema.reservations.id, r.id));
          out.push({ reservationId: r.id, action: "investigate" });
          continue;
        }
        await markOrderPaymentState(r.orderId, "expired", "reservation-expiry");
        out.push({ reservationId: r.id, action: "released" });
        continue;
      }
      if (!gateway) {
        out.push({ reservationId: r.id, action: "skipped_no_gateway" });
        continue;
      }
      let s = await gateway.retrieveSession(r.sessionId);
      if (s.status === "open") s = await gateway.expireSession(r.sessionId);
      if (s.paymentStatus === "paid") {
        await markOrderPaid(s, "reservation-expiry");
        out.push({ reservationId: r.id, action: "converted" });
      } else if (s.status === "expired") {
        await markOrderPaymentState(r.orderId, "expired", "reservation-expiry");
        out.push({ reservationId: r.id, action: "released" });
      } else {
        await db.update(schema.reservations).set({ state: "investigate" }).where(eq(schema.reservations.id, r.id));
        out.push({ reservationId: r.id, action: "investigate" });
      }
    } catch {
      out.push({ reservationId: r.id, action: "error" });
    }
  }
  return out;
}

export async function orderStatusByToken(token: string) {
  const [o] = await db
    .select({ publicCode: schema.orders.publicCode, paymentStatus: schema.orders.paymentStatus, fulfillmentStatus: schema.orders.fulfillmentStatus, totalMinor: schema.orders.totalMinor, currency: schema.orders.currency, createdAt: schema.orders.createdAt, id: schema.orders.id })
    .from(schema.orders)
    .where(eq(schema.orders.tokenHash, hashToken(token)));
  if (!o) return null;
  const items = await db.select({ title: schema.orderItems.titleSnapshot, unitPriceMinor: schema.orderItems.unitPriceMinor, quantity: schema.orderItems.quantity }).from(schema.orderItems).where(eq(schema.orderItems.orderId, o.id));
  return { ...o, id: undefined, items };
}
