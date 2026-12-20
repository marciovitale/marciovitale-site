import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/http";
import { unsubscribe } from "@/modules/audience/service";
import { config } from "@/lib/config";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return new NextResponse("Origem não permitida", { status: 403 });
  }
  const form = await req.formData();
  const token = String(form.get("token") ?? "").slice(0, 100);
  const ok = token ? Boolean(await unsubscribe(token)) : false;
  return NextResponse.redirect(new URL(`/newsletter?status=${ok ? "unsubscribe-ok" : "invalido"}`, config().APP_URL), 303);
}
