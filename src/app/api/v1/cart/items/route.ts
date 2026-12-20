import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { addToCart, CART_TTL_MS, CommerceError, findCart, getOrCreateCart, removeFromCart } from "@/modules/commerce/service";
import { CART_COOKIE } from "@/modules/commerce/cookies";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({ skuId: z.string().uuid(), quantity: z.number().int().min(1).max(20) });

export async function POST(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    if (!(await rateLimit(`cart:${clientIp(req.headers)}`, 60, 60))) throw new HttpError(429, "rate_limited", "Muitas tentativas. Aguarde um pouco.");
    const body = Body.parse(await readJson(req));
    const jar = await cookies();
    const { cartId, token } = await getOrCreateCart(jar.get(CART_COOKIE)?.value);
    try {
      await addToCart(cartId, body.skuId, body.quantity);
    } catch (e) {
      if (e instanceof CommerceError) throw new HttpError(e.code === "not_for_sale" ? 422 : 409, e.code, e.message);
      throw e;
    }
    jar.set(CART_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: CART_TTL_MS / 1000 });
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    const skuId = z.string().uuid().parse(new URL(req.url).searchParams.get("skuId"));
    const jar = await cookies();
    const cart = await findCart(jar.get(CART_COOKIE)?.value);
    if (cart) await removeFromCart(cart.id, skuId);
    return NextResponse.json({ ok: true });
  });
}
