import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/http";
import { getCertificate } from "@/modules/art/queries";

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  return handle(req, async () => {
    const c = await getCertificate((await ctx.params).code.slice(0, 64));
    if (!c) throw new HttpError(404, "not_found", "Certificado não encontrado.");
    return NextResponse.json({ data: c });
  });
}
