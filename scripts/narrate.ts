/**
 * Gera a narração (ElevenLabs) de tudo o que está publicado e ainda não tem áudio.
 * Roda no vercel-build; idempotente e com limite de tempo. O que faltar fica para o cron diário.
 * Em builds de prévia não gera nada (gastaria a cota num banco que ninguém visita), só informa a conta.
 *
 * Uso: pnpm narration:generate
 */
import { narrateAll, narrationPlan } from "@/modules/narration/service";

const log = (m: string) => console.log(`narration:generate: ${m}`);

async function main() {
  const p = await narrationPlan();
  if (p) log(`plano ${p.tier}, ${p.remaining} de ${p.limit} créditos restantes${p.resetsAt ? `, renova em ${p.resetsAt.toISOString().slice(0, 10)}` : ""}.`);
  else log("a chave não tem permissão para ler o plano da conta (User: Read); o plano é deduzido pela voz.");
  const out = await narrateAll({ maxItems: 600, maxMs: 10 * 60_000 });
  log(`${out.made.length} narrações novas, ${out.pending} faltando (${out.pendingChars} caracteres)${out.stopped ? `: ${out.stopped}` : ""}.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    // Nunca derruba o build por causa do áudio.
    console.error("narration:generate falhou:", e instanceof Error ? e.message : e);
    process.exit(0);
  });
