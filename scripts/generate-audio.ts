/**
 * Gera a audiodescrição das obras publicadas com a ElevenLabs (texto curatorial, voz escolhida pelo autor).
 * Roda no vercel-build depois do import. Idempotente: pula obras que já têm mídia "audio_description".
 *
 * - Sem ELEVENLABS_API_KEY ou sem Blob: não faz nada (o site usa a voz provisória do navegador).
 * - Voz: ELEVENLABS_VOICE_ID, ou a voz da conta cujo nome contém ELEVENLABS_VOICE_NAME (padrão "Carla").
 *   Se a voz não estiver na conta, avisa e não gera nada (não adiciona vozes à conta sozinho).
 * - Lê só obras publicadas, públicas e com direitos liberados; limite por build para controlar custo.
 * - O texto é a leitura curatorial e é anunciado como tal (não é intenção declarada do artista).
 *
 * Uso: pnpm audio:generate
 */
import { createHash } from "node:crypto";
import { and, eq, isNotNull, notExists } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";

const AUDIO_ROLE = "audio_description";
const MAX_PER_BUILD = 25;
const API = "https://api.elevenlabs.io";

async function findVoice(key: string, name: string): Promise<string | null> {
  const res = await fetch(`${API}/v2/voices?page_size=100&search=${encodeURIComponent(name)}`, { headers: { "xi-api-key": key } });
  if (!res.ok) throw new Error(`ElevenLabs /v2/voices respondeu ${res.status}`);
  const data = (await res.json()) as { voices?: { voice_id: string; name: string }[] };
  const want = name.toLowerCase();
  const v = (data.voices ?? []).find((x) => x.name.toLowerCase().includes(want));
  return v?.voice_id ?? null;
}

function script(title: string, text: string): string {
  return `${title}. Leitura curatorial. ${text.trim()}`;
}

async function main() {
  const c = config();
  const key = c.ELEVENLABS_API_KEY;
  if (!key) return console.log("audio:generate: sem ELEVENLABS_API_KEY, nada a gerar.");
  if (!c.BLOB_READ_WRITE_TOKEN) return console.log("audio:generate: sem Blob configurado, nada a gerar.");

  const voiceName = c.ELEVENLABS_VOICE_NAME || "Carla";
  const voiceId = c.ELEVENLABS_VOICE_ID || (await findVoice(key, voiceName));
  if (!voiceId) return console.log(`audio:generate: a voz "${voiceName}" não está na conta ElevenLabs; adicione-a à biblioteca ou defina ELEVENLABS_VOICE_ID.`);
  const model = c.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

  const rows = await db
    .select({ id: schema.artworks.id, slug: schema.artworks.slug, curatorialTitle: schema.artworks.curatorialTitle, provisionalTitle: schema.artworks.provisionalTitle, text: schema.artworks.narrativeShort })
    .from(schema.artworks)
    .where(
      and(
        eq(schema.artworks.status, "published"),
        eq(schema.artworks.isPublic, true),
        eq(schema.artworks.rightsStatus, "cleared"),
        isNotNull(schema.artworks.narrativeShort),
        notExists(
          db
            .select({ one: schema.artworkMedia.id })
            .from(schema.artworkMedia)
            .where(and(eq(schema.artworkMedia.artworkId, schema.artworks.id), eq(schema.artworkMedia.role, AUDIO_ROLE))),
        ),
      ),
    )
    .limit(MAX_PER_BUILD);

  let made = 0;
  for (const r of rows) {
    const title = r.curatorialTitle || r.provisionalTitle || "Obra sem título";
    if (!r.text?.trim()) continue;
    const res = await fetch(`${API}/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text: script(title, r.text), model_id: model, language_code: "pt" }),
    });
    if (!res.ok) {
      console.log(`audio:generate: falha em ${r.slug} (${res.status}); seguindo.`);
      if (res.status === 401 || res.status === 402 || res.status === 429) break;
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const checksum = createHash("sha256").update(buf).digest("hex");
    const blob = await put(`audio/obras/${r.slug}-${checksum.slice(0, 12)}.mp3`, buf, { access: "public", contentType: "audio/mpeg", token: c.BLOB_READ_WRITE_TOKEN, addRandomSuffix: false, allowOverwrite: true });
    await db.transaction(async (tx) => {
      const [asset] = await tx
        .insert(schema.assets)
        .values({
          storageKey: blob.pathname,
          url: blob.url,
          visibility: "public",
          checksumSha256: checksum,
          originalFilename: `${r.slug}.mp3`,
          mime: "audio/mpeg",
          bytes: buf.length,
          alt: `Audiodescrição de ${title}`,
          credit: `Voz sintética ElevenLabs (${voiceName})`,
          source: "elevenlabs",
          rightsStatus: "cleared",
          approved: true,
        })
        .returning({ id: schema.assets.id });
      await tx.insert(schema.artworkMedia).values({ artworkId: r.id, assetId: asset.id, role: AUDIO_ROLE, caption: "Audiodescrição (leitura curatorial)" });
    });
    made++;
  }
  console.log(`audio:generate: ${made} audiodescrições novas (voz ${voiceName}, modelo ${model}).`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    // Nunca derruba o build por causa do áudio: o site cai na voz do navegador.
    console.error("audio:generate falhou:", e instanceof Error ? e.message : e);
    process.exit(0);
  });
