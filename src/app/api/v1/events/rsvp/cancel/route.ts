import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/http";
import { cancelRsvp } from "@/modules/events/service";
import { config } from "@/lib/config";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return new NextResponse("Origem não permitida", { status: 403 });
  }
  const form = await req.formData();
  const token = String(form.get("token") ?? "").slice(0, 100);
  const r = token ? await cancelRsvp(token) : { outcome: "not_found" as const };
  const msg = r.outcome === "cancelled" || r.outcome === "already" ? "cancelado" : "invalido";
  return NextResponse.redirect(new URL(`/eventos?rsvp=${msg}`, config().APP_URL), 303);
}
