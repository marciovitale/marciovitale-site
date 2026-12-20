import "server-only";
import { config } from "@/lib/config";
import { publishDueScheduled } from "@/modules/content/service";
import { expireReservations, processPendingWebhooks } from "@/modules/commerce/service";
import { getGateway } from "@/modules/commerce/runtime";
import { buildHandlers } from "./handlers";
import { runOutbox } from "./outbox";
import { narrateAllPublished, narrationConfigured } from "@/modules/narration/service";

/** Execução de cron: lotes curtos, idempotentes. */
export async function runAllJobs() {
  config();
  const gateway = getGateway();
  const published = await publishDueScheduled();
  const webhooks = gateway ? await processPendingWebhooks(gateway) : [];
  const reservations = await expireReservations(gateway);
  const outbox = await runOutbox(buildHandlers(gateway), 25);
  // Narração do que foi publicado por agendamento ou ficou sem áudio (idempotente, poucos por execução).
  const narrations = narrationConfigured()
    ? (await narrateAllPublished(5).catch(() => [])).filter((n) => n.result.status === "ready" && n.result.created).map((n) => n.slug)
    : [];
  return { published, webhooks, reservations, outbox, narrations };
}
