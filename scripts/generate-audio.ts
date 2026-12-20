/**
 * Gera com a ElevenLabs a audiodescrição das obras (texto curatorial) e o áudio de boas-vindas de cada andar.
 * Roda no vercel-build depois do import. Idempotente: pula o que já tem áudio.
 *
 * - Sem ELEVENLABS_API_KEY ou sem Blob: não faz nada (o site usa a voz provisória do navegador).
 * - Vozes: Carla, Rafaella e Isabela, alternadas por andar (src/modules/visita/voices.ts).
 *   As obras usam a voz do 1º pavimento, onde ficam os destaques e os totens.
 *   Textos longos (acima de LONG_TEXT_CHARS) usam a Christine.
 *   ELEVENLABS_VOICE_ID, se definida, força uma voz única para tudo.
 * - Lê só obras publicadas, públicas e com direitos liberados; limite por build para controlar custo.
 * - O texto da obra é a leitura curatorial e é anunciado como tal (não é intenção declarada do artista).
 *
 * Uso: pnpm audio:generate
 */
import { createHash } from "node:crypto";
import { and, eq, isNotNull, notExists } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { FLOOR_INTRO, LONG_TEXT_CHARS, VOICES, floorVoice, introLocator } from "@/modules/visita/voices";

const AUDIO_ROLE = "audio_description";
const MAX_PER_BUILD = 25;
const API = "https://api.elevenlabs.io";

type Fail = { status: number; detail: string };

const script = (title: string, text: string) => `${title}. Leitura curatorial. ${text.trim()}`;

async function main() {
  const c = config();
  const key = c.ELEVENLABS_API_KEY;
  const token = c.BLOB_READ_WRITE_TOKEN;
  if (!key) return console.log("audio:generate: sem ELEVENLABS_API_KEY, nada a gerar.");
  if (!token) return console.log("audio:generate: sem Blob configurado, nada a gerar.");
  const model = c.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";
  const voiceFor = (slug: string) => (c.ELEVENLABS_VOICE_ID ? { id: c.ELEVENLABS_VOICE_ID, name: "voz do ambiente" } : floorVoice(slug));

  let stop = false;
  const tts = async (voiceId: string, text: string): Promise<Buffer | Fail> => {
    const res = await fetch(`${API}/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: model, language_code: "pt" }),
    });
    if (!res.ok) return { status: res.status, detail: (await res.text().catch(() => "")).slice(0, 200) };
    return Buffer.from(await res.arrayBuffer());
  };
  const failed = (what: string, r: Fail) => {
    console.log(`audio:generate: falha em ${what} (${r.status}) ${r.detail}`);
    if (r.status === 401 || r.status === 402 || r.status === 429) stop = true;
  };
  const store = async (path: string, buf: Buffer) => {
    const checksum = createHash("sha256").update(buf).digest("hex");
    const blob = await put(`${path}-${checksum.slice(0, 12)}.mp3`, buf, { access: "public", contentType: "audio/mpeg", token, addRandomSuffix: false, allowOverwrite: true });
    return { checksum, blob };
  };
  const asset = (blob: { pathname: string; url: string }, checksum: string, buf: Buffer, file: string, alt: string, voice: string, sourceLocator: string | null) => ({
    storageKey: blob.pathname,
    url: blob.url,
    visibility: "public" as const,
    checksumSha256: checksum,
    originalFilename: file,
    mime: "audio/mpeg",
    bytes: buf.length,
    alt,
    credit: `Voz sintética ElevenLabs (${voice})`,
    source: "elevenlabs",
    sourceLocator,
    rightsStatus: "cleared" as const,
    approved: true,
  });

  // 1) Boas-vindas de cada andar, na voz do andar.
  let intros = 0;
  for (const [slug, text] of Object.entries(FLOOR_INTRO)) {
    if (stop) break;
    const v = voiceFor(slug);
    const loc = introLocator(slug, v.id);
    const [have] = await db.select({ id: schema.assets.id }).from(schema.assets).where(eq(schema.assets.sourceLocator, loc));
    if (have) continue;
    const r = await tts(v.id, text);
    if (!Buffer.isBuffer(r)) {
      failed(`boas-vindas ${slug} (voz ${v.name})`, r);
      continue;
    }
    const { checksum, blob } = await store(`audio/andares/${slug}`, r);
    await db.insert(schema.assets).values(asset(blob, checksum, r, `${slug}.mp3`, `Boas-vindas: ${slug}`, v.name, loc));
    intros++;
  }

  // 2) Audiodescrição das obras publicadas, na voz do 1º pavimento.
  const art = voiceFor("destaques");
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
  for (const w of rows) {
    if (stop) break;
    const title = w.curatorialTitle || w.provisionalTitle || "Obra sem título";
    if (!w.text?.trim()) continue;
    const text = script(title, w.text);
    // Textos longos vão para a Christine (indicação do autor), salvo voz forçada no ambiente.
    const v = !c.ELEVENLABS_VOICE_ID && text.length > LONG_TEXT_CHARS ? VOICES.christine : art;
    const r = await tts(v.id, text);
    if (!Buffer.isBuffer(r)) {
      failed(`${w.slug} (voz ${v.name})`, r);
      continue;
    }
    const { checksum, blob } = await store(`audio/obras/${w.slug}`, r);
    await db.transaction(async (tx) => {
      const [a] = await tx.insert(schema.assets).values(asset(blob, checksum, r, `${w.slug}.mp3`, `Audiodescrição de ${title}`, v.name, null)).returning({ id: schema.assets.id });
      await tx.insert(schema.artworkMedia).values({ artworkId: w.id, assetId: a.id, role: AUDIO_ROLE, caption: "Audiodescrição (leitura curatorial)" });
    });
    made++;
  }
  console.log(`audio:generate: ${intros} boas-vindas e ${made} audiodescrições novas (modelo ${model}).`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    // Nunca derruba o build por causa do áudio: o site cai na voz do navegador.
    console.error("audio:generate falhou:", e instanceof Error ? e.message : e);
    process.exit(0);
  });
