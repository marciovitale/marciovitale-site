import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { CommerceError, createQuote, findCart, type ShippingTable } from "@/modules/commerce/service";
import { CART_COOKIE } from "@/modules/commerce/cookies";
import { getSettingUncached } from "@/modules/content/settings";

const Body = z.object({ postalCode: z.string().regex(/^\d{5}-?\d{3}$/, "CEP inválido"), country: z.literal("BR") });

export async function POST(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    const body = Body.parse(await readJson(req));
    const jar = await cookies();
    const cart = await findCart(jar.get(CART_COOKIE)?.value);
    if (!cart) throw new HttpError(404, "cart_not_found", "Carrinho não encontrado.");
    const shipping = await getSettingUncached<ShippingTable>("commerce.shipping", null);
    try {
      const q = await createQuote(cart.id, body, shipping);
      return NextResponse.json({ quoteId: q.id, subtotalMinor: Number(q.subtotalMinor), shippingMinor: Number(q.shippingMinor), totalMinor: Number(q.totalMinor), currency: q.currency, expiresAt: q.expiresAt });
    } catch (e) {
      if (e instanceof CommerceError) throw new HttpError(e.code === "shipping_not_configured" ? 422 : 409, e.code, e.message);
      throw e;
    }
  });
}
