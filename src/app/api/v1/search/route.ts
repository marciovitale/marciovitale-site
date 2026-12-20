import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/http";
import { search } from "@/modules/search/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  return handle(req, async () => {
    if (!(await rateLimit(`search:${clientIp(req.headers)}`, 60, 60))) throw new HttpError(429, "rate_limited", "Muitas buscas.");
    const sp = new URL(req.url).searchParams;
    const hits = await search(sp.get("q") ?? "", sp.get("vertical") ?? undefined);
    return NextResponse.json({ data: hits.map(({ rank: _rank, ...h }) => h) });
  });
}
