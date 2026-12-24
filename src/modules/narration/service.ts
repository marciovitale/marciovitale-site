import "server-only";
import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, like } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { displayTitle } from "@/modules/art/display";
import { VERTICALS } from "@/modules/content/verticals";
import { FLOOR_INTRO, floorVoice, introLocator } from "@/modules/visita/voices";
import { elevenLabs, failureReason, isAccountFailure, type TtsOk, type Voice } from "./elevenlabs";
import { artworkNarrationText, collectionNarrationText, contentNarrationText, narrationLocator, verticalNarrationText } from "./text";
import { LONG_TEXT_CHARS, MAX_NARRATION_CHARS, NARRATION_VOICES, narrationVoice } from "./voices";

const AUDIO_ROLE = "audio_description";

export type NarrationResult =
  | { status: "ready"; url: string; voice: string; created: boolean }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string; httpStatus?: number };

/** Só produção gera áudio na Vercel: builds de prévia gastavam a mesma cota em outro banco. */
export function narrationBlockedReason(): string | null {
  const c = config();
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return "ambiente de prévia não gera áudio";
  if (!c.ELEVENLABS_API_KEY) return "ELEVENLABS_API_KEY não configurada";
  if (!c.BLOB_READ_WRITE_TOKEN) return "armazenamento (Blob) não configurado";
  return null;
}
export const narrationConfigured = () => narrationBlockedReason() === null;

const client = () => elevenLabs(config().ELEVENLABS_API_KEY!, config().ELEVENLABS_MODEL_ID || "eleven_multilingual_v2");

export async function narrationPlan() {
  return config().ELEVENLABS_API_KEY ? client().plan() : null;
}

/** Voz padrão usada quando o plano gratuito recusa a voz escolhida; refeita quando o plano permitir. */
const isProvisional = (credit: string | null) => Boolean(credit?.includes("provisória"));

/** Áudio já gerado para este texto exato (qualquer mudança no texto pede áudio novo). O mais recente vale. */
export async function findNarration(text: string) {
  const [a] = await db
    .select({ url: schema.assets.url, credit: schema.assets.credit, createdAt: schema.assets.createdAt })
    .from(schema.assets)
    .where(and(eq(schema.assets.sourceLocator, narrationLocator(text)), eq(schema.assets.approved, true)))
    .orderBy(desc(schema.assets.createdAt))
    .limit(1);
  return a?.url ? a : null;
}

/** Sobe o MP3 ao Blob público e registra o asset. */
async function storeAudio(r: TtsOk, path: string, alt: string, sourceLocator: string) {
  const checksum = createHash("sha256").update(r.buf).digest("hex");
  const blob = await put(`${path}-${checksum.slice(0, 12)}.mp3`, r.buf, {
    access: "public",
    contentType: "audio/mpeg",
    token: config().BLOB_READ_WRITE_TOKEN,
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  const [a] = await db
    .insert(schema.assets)
    .values({
      storageKey: blob.pathname,
      url: blob.url,
      visibility: "public",
      checksumSha256: checksum,
      originalFilename: `${path.split("/").pop()}.mp3`,
      mime: "audio/mpeg",
      bytes: r.buf.length,
      alt: alt.slice(0, 300),
      credit: `Voz sintética ElevenLabs (${r.voice.name})`,
      source: "elevenlabs",
      sourceLocator,
      rightsStatus: "cleared",
      approved: true,
    })
    .onConflictDoNothing()
    .returning({ id: schema.assets.id });
  return { id: a?.id ?? null, url: blob.url };
}

type Speaker = Pick<ReturnType<typeof elevenLabs>, "speak">;

const textPath = (text: string) => `audio/narracao/${narrationLocator(text).slice(10, 26)}`;

async function generate(tts: Speaker, text: string, voice: Voice, save: (r: TtsOk) => Promise<{ url: string }>, fallbackVoice = true): Promise<NarrationResult & { account?: boolean }> {
  const r = await tts.speak(voice, text, { fallbackVoice });
  if ("status" in r) return { status: "failed", reason: failureReason(r), httpStatus: r.status, account: isAccountFailure(r) };
  const { url } = await save(r);
  return { status: "ready", url, voice: r.voice.name, created: true };
}

/** Gera (uma vez) a narração do texto com a ElevenLabs e guarda no Blob público. */
export async function ensureNarration(text: string, label: string): Promise<NarrationResult> {
  const clean = text.trim();
  if (!clean) return { status: "skipped", reason: "texto vazio" };
  const have = await findNarration(clean);
  if (have) return { status: "ready", url: have.url!, voice: have.credit ?? "", created: false };
  const blocked = narrationBlockedReason();
  if (blocked) return { status: "skipped", reason: blocked };
  if (clean.length > MAX_NARRATION_CHARS) return { status: "skipped", reason: `texto com ${clean.length} caracteres, acima do limite de ${MAX_NARRATION_CHARS} por narração` };
  return generate(client(), clean, narrationVoice(clean, config().ELEVENLABS_VOICE_ID), (r) => storeAudio(r, textPath(clean), `Narração: ${label}`, narrationLocator(clean)));
}

async function publishedContent(ids?: string[]) {
  return db
    .select({ id: schema.contents.id, slug: schema.contents.slug, title: schema.contentVersions.title, summary: schema.contentVersions.summary, bodyMd: schema.contentVersions.bodyMd })
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.publishedVersionId))
    .where(ids ? and(eq(schema.contents.status, "published"), inArray(schema.contents.id, ids)) : eq(schema.contents.status, "published"));
}

/** Narração da versão publicada de um conteúdo do CMS. */
export async function narrateContent(contentId: string): Promise<NarrationResult> {
  const [c] = await publishedContent([contentId]);
  if (!c) return { status: "skipped", reason: "conteúdo não publicado" };
  return ensureNarration(contentNarrationText(c), c.title);
}

/** Um áudio que falta (ou que está em voz provisória) e como guardá-lo. */
export type NarrationTask = { key: string; text: string; voice: Voice; save: (r: TtsOk) => Promise<{ url: string }> };

/**
 * O que falta narrar no site público, na ordem em que os créditos são gastos: apresentações, conteúdos,
 * coleções, boas-vindas da galeria virtual e obras (destaques primeiro).
 * Com `redoProvisional` (plano pago), inclui o que foi gravado em voz provisória.
 */
export async function pendingNarrations(redoProvisional: boolean): Promise<NarrationTask[]> {
  const forced = config().ELEVENLABS_VOICE_ID;
  const tasks: NarrationTask[] = [];
  const stale = (credit: string | null) => redoProvisional && isProvisional(credit);

  const collections = await db.select().from(schema.collections).where(eq(schema.collections.isPublic, true)).orderBy(asc(schema.collections.code));
  const texts = [
    ...VERTICALS.map((v) => ({ key: v.key as string, label: v.title, text: verticalNarrationText(v) })),
    ...(await publishedContent()).map((c) => ({ key: c.slug, label: c.title, text: contentNarrationText(c) })),
    ...collections.filter((c) => c.bodyMd || c.curatorialNote).map((c) => ({ key: c.slug, label: c.title, text: collectionNarrationText(c) })),
  ];
  for (const t of texts) {
    const text = t.text.trim();
    if (!text || text.length > MAX_NARRATION_CHARS) continue;
    const have = await findNarration(text);
    if (have && !stale(have.credit)) continue;
    tasks.push({ key: t.key, text, voice: narrationVoice(text, forced), save: (r) => storeAudio(r, textPath(text), `Narração: ${t.label}`, narrationLocator(text)) });
  }

  const intros = await db.select({ loc: schema.assets.sourceLocator, credit: schema.assets.credit }).from(schema.assets).where(like(schema.assets.sourceLocator, "floor-intro:%"));
  for (const [slug, text] of Object.entries(FLOOR_INTRO)) {
    const voice = forced ? { id: forced, name: "voz do ambiente" } : floorVoice(slug);
    const have = intros.filter((a) => a.loc?.startsWith(`floor-intro:${slug}:`));
    if (have.some((a) => a.loc === introLocator(slug, voice.id)) || (have.length && !have.every((a) => stale(a.credit)))) continue;
    tasks.push({ key: `boas-vindas ${slug}`, text, voice, save: (r) => storeAudio(r, `audio/andares/${slug}`, `Boas-vindas: ${slug}`, introLocator(slug, r.voice.id)) });
  }

  const works = await db
    .select()
    .from(schema.artworks)
    .where(and(eq(schema.artworks.status, "published"), eq(schema.artworks.isPublic, true), eq(schema.artworks.rightsStatus, "cleared")))
    .orderBy(desc(schema.artworks.featured), desc(schema.artworks.showcase), asc(schema.artworks.inventoryCode));
  const audios = await db
    .select({ mediaId: schema.artworkMedia.id, artworkId: schema.artworkMedia.artworkId, source: schema.assets.source, loc: schema.assets.sourceLocator, credit: schema.assets.credit })
    .from(schema.artworkMedia)
    .innerJoin(schema.assets, eq(schema.assets.id, schema.artworkMedia.assetId))
    .where(eq(schema.artworkMedia.role, AUDIO_ROLE));
  const byWork = new Map(audios.map((a) => [a.artworkId, a]));
  for (const w of works) {
    const title = displayTitle(w);
    const text = artworkNarrationText({ title, narrativeShort: w.narrativeShort, narrativeLong: w.narrativeLong });
    if (!text || text.length > MAX_NARRATION_CHARS) continue;
    const have = byWork.get(w.id);
    if (have) {
      // Gravação própria, enviada pelo CMS, nunca é trocada.
      if (have.source !== "elevenlabs") continue;
      const edited = have.loc !== null && have.loc !== narrationLocator(text);
      if (!edited && !stale(have.credit)) continue;
    }
    const voice = forced ? { id: forced, name: "voz do ambiente" } : text.length > LONG_TEXT_CHARS ? NARRATION_VOICES.christine : floorVoice("destaques");
    tasks.push({
      key: w.slug,
      text,
      voice,
      save: async (r) => {
        const a = await storeAudio(r, `audio/obras/${w.slug}`, `Audiodescrição de ${title}`, narrationLocator(text));
        if (!a.id) return a;
        if (have) await db.update(schema.artworkMedia).set({ assetId: a.id }).where(eq(schema.artworkMedia.id, have.mediaId));
        else await db.insert(schema.artworkMedia).values({ artworkId: w.id, assetId: a.id, role: AUDIO_ROLE, caption: "Audiodescrição (leitura curatorial)" });
        return a;
      },
    });
  }
  return tasks;
}

export type NarrateAllResult = { made: string[]; pending: number; pendingChars: number; stopped: string | null };

/** Gera o que faltar em todo o site (build, cron e botão do CMS). Para na primeira falha de conta ou cota. */
export async function narrateAll({ maxItems, maxMs }: { maxItems: number; maxMs: number }): Promise<NarrateAllResult> {
  const blocked = narrationBlockedReason();
  const tts = blocked ? null : client();
  const paid = tts ? await tts.isPaid(narrationVoice("", config().ELEVENLABS_VOICE_ID)).catch(() => false) : false;
  const queue = await pendingNarrations(paid);
  const total = queue.length;
  const made: string[] = [];
  let stopped = blocked;
  let started = 0;
  let doneChars = 0;
  const deadline = Date.now() + maxMs;

  const worker = async () => {
    while (tts && !stopped && started < maxItems && Date.now() < deadline) {
      const t = queue[started++];
      if (!t) return;
      const r = await generate(tts, t.text, t.voice, t.save, !paid).catch((e): Awaited<ReturnType<typeof generate>> => ({ status: "failed", reason: e instanceof Error ? e.message : "erro" }));
      if (r.status === "ready") {
        made.push(t.key);
        doneChars += t.text.length;
      } else {
        console.log(`narração ${t.key}: ${r.reason}`);
        if ("account" in r && r.account) stopped = r.reason;
      }
    }
  };
  // O plano gratuito aceita poucas chamadas simultâneas.
  await Promise.all(Array.from({ length: paid ? 3 : 1 }, worker));
  return { made, pending: total - made.length, pendingChars: queue.reduce((n, t) => n + t.text.length, 0) - doneChars, stopped };
}
