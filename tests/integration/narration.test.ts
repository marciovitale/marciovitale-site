import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { resetDb } from "../fixtures/db";

vi.mock("@vercel/blob", () => ({ put: vi.fn(async (path: string) => ({ pathname: path, url: `https://blob.test/${path}` })) }));
vi.mock("@/lib/config", async (orig) => {
  const m = await orig<typeof import("@/lib/config")>();
  return { ...m, config: () => ({ ...m.config(), ELEVENLABS_API_KEY: "k", BLOB_READ_WRITE_TOKEN: "t", ELEVENLABS_VOICE_ID: undefined }) };
});

import { db, schema } from "@/lib/db";
import { narrateAll, pendingNarrations } from "@/modules/narration/service";

/** ElevenLabs falsa: no gratuito recusa as vozes escolhidas; ao acabar a cota responde 401 quota_exceeded. */
function fakeElevenLabs(tier: "free" | "creator", quota = Infinity, canReadPlan = true) {
  const spoken: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.endsWith("/subscription") && !canReadPlan) return new Response("missing_permissions", { status: 401 });
    if (url.endsWith("/subscription")) return Response.json({ tier, character_count: 0, character_limit: 10_000 });
    if (url.endsWith("/voices")) return Response.json({ voices: [{ voice_id: "sarah", name: "Sarah", category: "premade" }] });
    if (tier === "free" && !url.includes("/sarah?")) return new Response('{"detail":{"code":"paid_plan_required"}}', { status: 402 });
    const { text } = JSON.parse(String(init?.body)) as { text: string };
    if (spoken.length >= quota) return new Response('{"detail":{"code":"quota_exceeded"}}', { status: 401 });
    spoken.push(text);
    return new Response(`${tier}:${text}`);
  });
  return spoken;
}

const makeWork = async (code: string, featured = false) =>
  (await db.insert(schema.artworks).values({ inventoryCode: code, slug: code.toLowerCase(), provisionalTitle: `Obra ${code}`, status: "published", rightsStatus: "cleared", isPublic: true, featured, narrativeShort: `Texto ${code}.` }).returning())[0];
const audioOf = async (artworkId: string) =>
  db.select({ credit: schema.assets.credit, source: schema.assets.source }).from(schema.artworkMedia).innerJoin(schema.assets, eq(schema.assets.id, schema.artworkMedia.assetId)).where(eq(schema.artworkMedia.artworkId, artworkId));
const all = { maxItems: 500, maxMs: 60_000 };

describe("narração de todo o site", () => {
  beforeEach(resetDb);
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("cobre verticais, coleções, boas-vindas e obras, com destaques primeiro, e não repete", async () => {
    await db.insert(schema.collections).values({ code: "T-C", slug: "t-c", title: "Coleção T", bodyMd: "Sobre.", isPublic: true });
    await makeWork("T-1");
    await makeWork("T-2", true);
    const keys = (await pendingNarrations(false)).map((t) => t.key);
    expect(keys).toEqual(expect.arrayContaining(["musica-composicao", "t-c", "boas-vindas colecoes"]));
    expect(keys.slice(-2)).toEqual(["t-2", "t-1"]);

    fakeElevenLabs("creator");
    const r = await narrateAll(all);
    expect(r).toMatchObject({ pending: 0, pendingChars: 0, stopped: null });
    expect(r.made).toHaveLength(keys.length);
    expect((await narrateAll(all)).made).toEqual([]);
  });

  it("para quando os créditos acabam e diz quanto falta", async () => {
    const w = await makeWork("T-1");
    fakeElevenLabs("free", 2);
    const r = await narrateAll(all);
    expect(r.made).toHaveLength(2);
    expect(r.stopped).toMatch(/créditos/);
    expect(r.pending).toBeGreaterThan(0);
    expect(await audioOf(w.id)).toEqual([]);
  });

  it("plano pago refaz uma vez o que estava em voz provisória; texto editado gera áudio novo", async () => {
    const w = await makeWork("T-1");
    fakeElevenLabs("free");
    await narrateAll(all);
    expect((await audioOf(w.id))[0].credit).toMatch(/provisória/);

    const spoken = fakeElevenLabs("creator");
    expect((await narrateAll(all)).pending).toBe(0);
    const now = await audioOf(w.id);
    expect(now).toHaveLength(1);
    expect(now[0].credit).toBe("Voz sintética ElevenLabs (Rafaella)");
    spoken.length = 0;
    await narrateAll(all);
    expect(spoken).toEqual([]);

    await db.update(schema.artworks).set({ narrativeShort: "Texto novo." }).where(eq(schema.artworks.id, w.id));
    expect((await narrateAll(all)).made).toEqual(["t-1"]);
    expect(await audioOf(w.id)).toHaveLength(1);
  });

  it("sem permissão para ler o plano, descobre o plano pago pela voz", async () => {
    const w = await makeWork("T-1");
    fakeElevenLabs("free", Infinity, false);
    await narrateAll(all);
    expect((await audioOf(w.id))[0].credit).toMatch(/provisória/);
    fakeElevenLabs("creator", Infinity, false);
    await narrateAll(all);
    expect((await audioOf(w.id))[0].credit).toBe("Voz sintética ElevenLabs (Rafaella)");
  });

  it("não troca gravação própria nem gera em build de prévia", async () => {
    const w = await makeWork("T-1");
    const [a] = await db.insert(schema.assets).values({ storageKey: "x", url: "/x.mp3", visibility: "public", checksumSha256: "x", originalFilename: "x.mp3", mime: "audio/mpeg", bytes: 1, approved: true, rightsStatus: "cleared", source: "upload" }).returning();
    await db.insert(schema.artworkMedia).values({ artworkId: w.id, assetId: a.id, role: "audio_description" });
    expect((await pendingNarrations(true)).map((t) => t.key)).not.toContain("t-1");

    vi.stubEnv("VERCEL_ENV", "preview");
    const spoken = fakeElevenLabs("creator");
    const r = await narrateAll(all);
    expect(spoken).toEqual([]);
    expect(r.stopped).toMatch(/prévia/);
  });
});
