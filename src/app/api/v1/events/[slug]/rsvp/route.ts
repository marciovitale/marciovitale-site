import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, readJson } from "@/lib/http";
import { rsvp, RsvpError } from "@/modules/events/service";
import { subscribe } from "@/modules/audience/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const Body = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  partySize: z.number().int().min(1).max(11),
  accessibilityNotes: z.string().max(500).nullable().optional(),
  inviteToken: z.string().max(100).nullable().optional(),
  newsletterOptIn: z.boolean().optional(),
  website: z.string().optional().nullable(),
});

export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(req, async () => {
    assertSameOrigin(req);
    if (!(await rateLimit(`rsvp:${clientIp(req.headers)}`, 15, 3600))) throw new HttpError(429, "rate_limited", "Muitas tentativas. Tente mais tarde.");
    const body = Body.parse(await readJson(req));
    if (body.website) return NextResponse.json({ status: "confirmed" }); // honeypot: resposta neutra
    const { slug } = await ctx.params;
    try {
      const r = await rsvp(slug, body);
      if (body.newsletterOptIn) await subscribe(body.email, ["eventos"], "rsvp");
      return NextResponse.json({ status: r.rsvp.status });
    } catch (e) {
      if (e instanceof RsvpError) throw new HttpError(e.code === "not_found" ? 404 : 422, e.code, e.message);
      throw e;
    }
  });
}
