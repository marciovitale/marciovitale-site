import "server-only";
import { config } from "@/lib/config";
import { publishDueScheduled } from "@/modules/content/service";
import { expireReservations, processPendingWebhooks } from "@/modules/commerce/service";
import { getGateway } from "@/modules/commerce/runtime";
import { buildHandlers } from "./handlers";
import { runOutbox } from "./outbox";
import { narrateAll } from "@/modules/narration/service";

/** Execução de cron: lotes curtos, idempotentes. */
export async function runAllJobs() {
  config();
  const gateway = getGateway();
  const published = await publishDueScheduled();
  const webhooks = gateway ? await processPendingWebhooks(gateway) : [];
  const reservations = await expireReservations(gateway);
  const outbox = await runOutbox(buildHandlers(gateway), 25);
  // Narração do que ficou sem áudio (idempotente, com limite de tempo por execução).
  const narrations = (await narrateAll({ maxItems: 60, maxMs: 120_000 }).catch(() => null))?.made ?? [];
  return { published, webhooks, reservations, outbox, narrations };
}
