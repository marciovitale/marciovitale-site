import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { safeEqual } from "@/lib/crypto";
import { runAllJobs } from "@/modules/jobs/run";

async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const result = await runAllJobs();
  if (result.published.length) revalidateTag("content", "max");
  if (result.narrations.length) {
    revalidateTag("narration", "max");
    revalidateTag("art", "max");
  }
  if (result.webhooks.length || result.reservations.length) revalidateTag("art", "max");
  console.info(JSON.stringify({ level: "info", msg: "jobs.run", published: result.published.length, webhooks: result.webhooks.length, reservations: result.reservations.length, outbox: result.outbox.length }));
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}

export const GET = run;
export const POST = run;
