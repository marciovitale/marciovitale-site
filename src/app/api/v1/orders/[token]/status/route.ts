import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/http";
import { orderStatusByToken } from "@/modules/commerce/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  return handle(req, async () => {
    if (!(await rateLimit(`order-status:${clientIp(req.headers)}`, 60, 60))) throw new HttpError(429, "rate_limited", "Muitas tentativas.");
    const { token } = await ctx.params;
    const o = token.length <= 100 ? await orderStatusByToken(token) : null;
    if (!o) throw new HttpError(404, "not_found", "Pedido não encontrado.");
    return NextResponse.json({ code: o.publicCode, paymentStatus: o.paymentStatus, fulfillmentStatus: o.fulfillmentStatus, totalMinor: Number(o.totalMinor), currency: o.currency });
  });
}
