import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/http";
import { listPublished } from "@/modules/content/queries";

const Q = z.object({ vertical: z.string().max(40).optional(), type: z.string().max(20).optional() });

export async function GET(req: Request) {
  return handle(req, async () => {
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    const items = await listPublished({ vertical: q.vertical, type: q.type, limit: 50 });
    return NextResponse.json({ data: items.map(({ bodyMd: _b, ...i }) => i) });
  });
}
