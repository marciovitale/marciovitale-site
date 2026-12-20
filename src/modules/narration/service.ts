import "server-only";
import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { elevenLabs } from "./elevenlabs";
import { contentNarrationText, narrationLocator } from "./text";
import { MAX_NARRATION_CHARS, narrationVoice } from "./voices";

export type NarrationResult =
  | { status: "ready"; url: string; voice: string; created: boolean }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string; httpStatus?: number };

export function narrationConfigured() {
  const c = config();
  return Boolean(c.ELEVENLABS_API_KEY && c.BLOB_READ_WRITE_TOKEN);
}

/** Áudio já gerado para este texto exato (qualquer mudança no texto pede áudio novo). */
export async function findNarration(text: string) {
  const [a] = await db
    .select({ url: schema.assets.url, credit: schema.assets.credit, createdAt: schema.assets.createdAt })
    .from(schema.assets)
    .where(and(eq(schema.assets.sourceLocator, narrationLocator(text)), eq(schema.assets.approved, true)))
    .limit(1);
  return a?.url ? a : null;
}

/** Gera (uma vez) a narração do texto com a ElevenLabs e guarda no Blob público. */
export async function ensureNarration(text: string, label: string): Promise<NarrationResult> {
  const clean = text.trim();
  if (!clean) return { status: "skipped", reason: "texto vazio" };
  const have = await findNarration(clean);
  if (have) return { status: "ready", url: have.url!, voice: have.credit ?? "", created: false };
  const c = config();
  if (!c.ELEVENLABS_API_KEY) return { status: "skipped", reason: "ELEVENLABS_API_KEY não configurada" };
  if (!c.BLOB_READ_WRITE_TOKEN) return { status: "skipped", reason: "armazenamento (Blob) não configurado" };
  if (clean.length > MAX_NARRATION_CHARS) return { status: "skipped", reason: `texto com ${clean.length} caracteres, acima do limite de ${MAX_NARRATION_CHARS} por narração` };

  const v = narrationVoice(clean, c.ELEVENLABS_VOICE_ID);
  const r = await elevenLabs(c.ELEVENLABS_API_KEY, c.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2").speak(v, clean);
  if ("status" in r) {
    const reason = r.status === 401 ? "chave da ElevenLabs recusada" : r.status === 402 || /quota/i.test(r.detail) ? "cota ou plano da ElevenLabs insuficiente" : r.status === 429 ? "limite de uso da ElevenLabs, tente mais tarde" : `erro da ElevenLabs (${r.status})`;
    return { status: "failed", reason, httpStatus: r.status };
  }
  const locator = narrationLocator(clean);
  const checksum = createHash("sha256").update(r.buf).digest("hex");
  const blob = await put(`audio/narracao/${locator.slice(10, 26)}-${checksum.slice(0, 12)}.mp3`, r.buf, {
    access: "public",
    contentType: "audio/mpeg",
    token: c.BLOB_READ_WRITE_TOKEN,
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  await db
    .insert(schema.assets)
    .values({
      storageKey: blob.pathname,
      url: blob.url,
      visibility: "public",
      checksumSha256: checksum,
      originalFilename: `${locator.slice(10, 26)}.mp3`,
      mime: "audio/mpeg",
      bytes: r.buf.length,
      alt: `Narração: ${label}`.slice(0, 300),
      credit: `Voz sintética ElevenLabs (${r.voice.name})`,
      source: "elevenlabs",
      sourceLocator: locator,
      rightsStatus: "cleared",
      approved: true,
    })
    .onConflictDoNothing();
  return { status: "ready", url: blob.url, voice: r.voice.name, created: true };
}

async function publishedContent(ids?: string[]) {
  const q = db
    .select({ id: schema.contents.id, slug: schema.contents.slug, title: schema.contentVersions.title, summary: schema.contentVersions.summary, bodyMd: schema.contentVersions.bodyMd })
    .from(schema.contents)
    .innerJoin(schema.contentVersions, eq(schema.contentVersions.id, schema.contents.publishedVersionId))
    .where(ids ? and(eq(schema.contents.status, "published"), inArray(schema.contents.id, ids)) : eq(schema.contents.status, "published"));
  return q;
}

/** Narração da versão publicada de um conteúdo do CMS. */
export async function narrateContent(contentId: string): Promise<NarrationResult> {
  const [c] = await publishedContent([contentId]);
  if (!c) return { status: "skipped", reason: "conteúdo não publicado" };
  return ensureNarration(contentNarrationText(c), c.title);
}

/** Gera o que faltar para os conteúdos publicados (build e botão do CMS). Para na primeira falha de cota. */
export async function narrateAllPublished(limit = 10) {
  const rows = await publishedContent();
  const out: { slug: string; result: NarrationResult }[] = [];
  let made = 0;
  for (const c of rows) {
    if (made >= limit) break;
    const result = await ensureNarration(contentNarrationText(c), c.title);
    out.push({ slug: c.slug, result });
    if (result.status === "ready" && result.created) made++;
    if (result.status === "failed" && [401, 402, 429].includes(result.httpStatus ?? 0)) break;
    if (result.status === "skipped" && /configurad/.test(result.reason)) break;
  }
  return out;
}
