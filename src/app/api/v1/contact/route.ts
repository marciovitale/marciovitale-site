import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { createContactRequest } from "@/modules/audience/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  kind: z.enum(["geral", "galeria", "imprensa", "palestra", "musica", "projeto"]).default("geral"),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(5000),
  website: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  return handle(req, async () => {
    assertSameOrigin(req);
    if (!(await rateLimit(`contact:${clientIp(req.headers)}`, 5, 3600))) throw new HttpError(429, "rate_limited", "Muitas mensagens. Tente mais tarde.");
    const { website, ...body } = Body.parse(await readJson(req));
    if (!website) await createContactRequest(body);
    return NextResponse.json({ ok: true }, { status: 202 });
  });
}
