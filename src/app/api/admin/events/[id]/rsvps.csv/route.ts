import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, async () => {
    const u = await requireUser("events:rsvps");
    const { id } = await ctx.params;
    const rows = await db.select().from(schema.eventRsvps).where(eq(schema.eventRsvps.eventId, id)).orderBy(asc(schema.eventRsvps.createdAt));
    await audit({ actorId: u.userId, action: "rsvps.export", entityType: "event", entityId: id, diff: { rows: rows.length } });
    const csv = toCsv(["nome", "email", "pessoas", "status", "acessibilidade", "criado_em"], rows.map((r) => [r.name, r.emailNormalized, r.partySize, r.status, r.accessibilityNotes ?? "", r.createdAt.toISOString()]));
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="rsvps-${id}.csv"` } });
  });
}
