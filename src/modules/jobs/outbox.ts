import "server-only";
import { and, eq, inArray, lte, or, isNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export type OutboxRow = typeof schema.outbox.$inferSelect;
export type Handler = (row: OutboxRow) => Promise<void>;

/**
 * Reivindica um lote com FOR UPDATE SKIP LOCKED e lease. A execução acontece fora da
 * transação; a conclusão só é gravada se o lease_token ainda for o nosso.
 */
export async function claimBatch(limit = 10, leaseMs = 60_000): Promise<OutboxRow[]> {
  const leaseToken = crypto.randomUUID();
  const leaseUntil = new Date(Date.now() + leaseMs);
  const now = new Date();
  return db.transaction(async (tx) => {
    const candidates = await tx
      .select({ id: schema.outbox.id })
      .from(schema.outbox)
      .where(
        and(
          lte(schema.outbox.runAfter, now),
          or(
            inArray(schema.outbox.state, ["pending", "failed"]),
            and(eq(schema.outbox.state, "running"), or(isNull(schema.outbox.leaseUntil), lt(schema.outbox.leaseUntil, now))),
          ),
        ),
      )
      .orderBy(schema.outbox.runAfter)
      .limit(limit)
      .for("update", { skipLocked: true });
    if (candidates.length === 0) return [];
    return tx
      .update(schema.outbox)
      .set({ state: "running", leaseToken, leaseUntil, attempts: sql`${schema.outbox.attempts} + 1`, updatedAt: now })
      .where(inArray(schema.outbox.id, candidates.map((c) => c.id)))
      .returning();
  });
}

function backoffMs(attempt: number): number {
  const base = Math.min(60 * 60 * 1000, 30_000 * 2 ** (attempt - 1));
  return Math.round(base / 2 + Math.random() * (base / 2)); // jitter
}

export async function runOutbox(handlers: Record<string, Handler>, limit = 10) {
  const batch = await claimBatch(limit);
  const results: { id: string; topic: string; state: string }[] = [];
  for (const row of batch) {
    const handler = handlers[row.topic];
    try {
      if (!handler) throw new Error(`sem handler para ${row.topic}`);
      await handler(row);
      await db
        .update(schema.outbox)
        // Payload pode conter e-mail/tokens: apagado após sucesso.
        .set({ state: "done", payload: { redacted: true }, lastError: null, leaseToken: null, leaseUntil: null, updatedAt: new Date() })
        .where(and(eq(schema.outbox.id, row.id), eq(schema.outbox.leaseToken, row.leaseToken!)));
      results.push({ id: row.id, topic: row.topic, state: "done" });
    } catch (err) {
      const dead = row.attempts >= row.maxAttempts;
      await db
        .update(schema.outbox)
        .set({
          state: dead ? "dead" : "failed",
          runAfter: new Date(Date.now() + backoffMs(row.attempts)),
          lastError: (err instanceof Error ? err.message : String(err)).slice(0, 500),
          leaseToken: null,
          leaseUntil: null,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.outbox.id, row.id), eq(schema.outbox.leaseToken, row.leaseToken!)));
      results.push({ id: row.id, topic: row.topic, state: dead ? "dead" : "failed" });
    }
  }
  return results;
}
