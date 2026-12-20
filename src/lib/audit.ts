import "server-only";
import { db, schema, type Tx } from "@/lib/db";

const SECRET_KEYS = /pass|secret|token|totp|key|card|cvc|address/i;

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[redacted]" : redact(v)]),
    );
  }
  return value;
}

export async function audit(
  entry: { actorId?: string | null; action: string; entityType: string; entityId?: string | null; diff?: unknown },
  tx?: Tx,
) {
  const runner = tx ?? db;
  await runner.insert(schema.auditLogs).values({
    actorId: entry.actorId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    diff: entry.diff === undefined ? null : redact(entry.diff),
  });
}
