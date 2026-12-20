import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/http";
import { listPublicArtworks } from "@/modules/art/queries";

const Q = z.object({ collection: z.string().max(96).optional(), medium: z.string().max(40).optional(), availability: z.string().max(20).optional() });

export async function GET(req: Request) {
  return handle(req, async () => {
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    return NextResponse.json({ data: await listPublicArtworks({ collection: q.collection, technique: q.medium, availability: q.availability }) });
  });
}
