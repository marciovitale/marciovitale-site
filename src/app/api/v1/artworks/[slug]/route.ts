import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/http";
import { getPublicArtwork } from "@/modules/art/queries";

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  return handle(req, async () => {
    const a = await getPublicArtwork((await ctx.params).slug);
    if (!a) throw new HttpError(404, "not_found", "Obra não encontrada.");
    return NextResponse.json({ data: a });
  });
}
