import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { subscribe } from "@/modules/audience/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({ email: z.string().trim().email().max(200), consent: z.literal(true, { message: "Consentimento obrigatório" }), topics: z.array(z.string().max(30)).max(10).default([]), website: z.string().nullable().optional() });

export async function POST(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    if (!(await rateLimit(`newsletter:${clientIp(req.headers)}`, 10, 3600))) throw new HttpError(429, "rate_limited", "Muitas tentativas. Tente mais tarde.");
    const body = Body.parse(await readJson(req));
    if (!body.website) await subscribe(body.email, body.topics);
    // Resposta idêntica para qualquer caso: não revela se o e-mail já estava inscrito.
    return NextResponse.json({ status: "pending_confirmation" }, { status: 202 });
  });
}
