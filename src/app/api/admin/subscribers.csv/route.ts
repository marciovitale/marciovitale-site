import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";

export async function GET(req: Request) {
  return handle(req, async () => {
    const u = await requireUser("audience:read");
    const rows = await db.select().from(schema.subscribers).orderBy(asc(schema.subscribers.createdAt));
    await audit({ actorId: u.userId, action: "subscribers.export", entityType: "subscribers", diff: { rows: rows.length } });
    const csv = toCsv(["email", "status", "temas", "versao_consentimento", "origem", "criado_em", "confirmado_em", "descadastrado_em"], rows.map((s) => [s.email, s.status, s.topics.join("|"), s.consentVersion, s.source, s.createdAt.toISOString(), s.confirmedAt?.toISOString() ?? "", s.unsubscribedAt?.toISOString() ?? ""]));
    return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="assinantes.csv"' } });
  });
}
