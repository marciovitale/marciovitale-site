import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/http";
import { LED_ALL, listLedWorks } from "@/modules/visita/floors";

const Q = z.object({ collection: z.string().min(1).max(96).default(LED_ALL) });

/** Obras públicas de uma coleção (ou de todas) para o painel de LED da galeria virtual. */
export async function GET(req: Request) {
  return handle(req, async () => {
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    return NextResponse.json({ data: await listLedWorks(q.collection) });
  });
}
