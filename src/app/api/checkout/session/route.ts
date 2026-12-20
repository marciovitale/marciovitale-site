import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { CommerceError, findCart, reserveOrder, startCheckout } from "@/modules/commerce/service";
import { CART_COOKIE } from "@/modules/commerce/cookies";
import { getGateway } from "@/modules/commerce/runtime";
import { flagEnabled } from "@/modules/content/settings";
import { config } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({ quoteId: z.string().uuid(), email: z.string().email().max(200), acceptTerms: z.literal(true) });

export async function POST(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    if (!(await rateLimit(`checkout:${clientIp(req.headers)}`, 10, 60))) throw new HttpError(429, "rate_limited", "Muitas tentativas. Aguarde um pouco.");
    const gateway = getGateway();
    if (!gateway || !config().stripeConfigured || !(await flagEnabled("commerce.checkout"))) {
      throw new HttpError(503, "checkout_disabled", "O pagamento online ainda não está habilitado. Use o contato para adquirir esta obra.");
    }
    const idem = req.headers.get("idempotency-key");
    if (!idem || idem.length > 100) throw new HttpError(400, "idempotency_key_required", "Idempotency-Key obrigatório.");
    const body = Body.parse(await readJson(req));
    const jar = await cookies();
    const cart = await findCart(jar.get(CART_COOKIE)?.value);
    if (!cart) throw new HttpError(404, "cart_not_found", "Carrinho não encontrado.");
    let reserved;
    try {
      reserved = await reserveOrder(body.quoteId, cart.id, `${cart.id}:${idem}`, body.email);
    } catch (e) {
      if (e instanceof CommerceError) throw new HttpError(e.code === "conflict" ? 409 : 422, e.code, e.message);
      throw e;
    }
    if (reserved.replay || !reserved.token) {
      throw new HttpError(409, "duplicate_request", "Esta tentativa de pagamento já foi iniciada. Verifique seu e-mail ou recomece pelo carrinho.");
    }
    try {
      const session = await startCheckout(gateway, reserved.order.id, config().APP_URL, reserved.token);
      return NextResponse.json({ orderCode: reserved.order.publicCode, checkoutUrl: session.url });
    } catch {
      throw new HttpError(502, "payment_provider_unavailable", "Não foi possível abrir o pagamento agora. Sua reserva está protegida; tente novamente em instantes.");
    }
  });
}
