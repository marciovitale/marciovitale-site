import { getPublicEvent } from "@/modules/events/service";
import { buildIcs } from "@/modules/events/ics";
import { absoluteUrl } from "@/lib/site";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const e = await getPublicEvent(slug);
  if (!e || e.status !== "published") return new Response("Not found", { status: 404 });
  const ics = buildIcs({ uid: `${e.id}@marciovitale.com.br`, title: e.title, start: e.startAt, end: e.endAt, location: [e.venueName, e.addressPublic].filter(Boolean).join(" — "), url: absoluteUrl(`/eventos/${e.slug}`) });
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${e.slug}.ics"` } });
}
