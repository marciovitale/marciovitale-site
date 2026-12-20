/**
 * Gera a narração (ElevenLabs) dos conteúdos publicados que ainda não têm áudio.
 * Roda no vercel-build; idempotente (mesmo texto nunca é gerado duas vezes) e com limite por execução.
 * Sem ELEVENLABS_API_KEY ou Blob, não faz nada: o site usa a voz do navegador.
 *
 * Uso: pnpm narration:generate
 */
import { narrateAllPublished, narrationConfigured } from "@/modules/narration/service";

async function main() {
  if (!narrationConfigured()) return console.log("narration:generate: ElevenLabs ou Blob não configurados, nada a gerar.");
  const out = await narrateAllPublished(10);
  for (const o of out) if (o.result.status !== "ready" || o.result.created) console.log(`narration:generate: ${o.slug}: ${o.result.status}${"reason" in o.result ? ` (${o.result.reason})` : ""}`);
  console.log(`narration:generate: ${out.filter((o) => o.result.status === "ready" && o.result.created).length} narrações novas.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("narration:generate falhou:", e instanceof Error ? e.message : e);
    process.exit(0);
  });
