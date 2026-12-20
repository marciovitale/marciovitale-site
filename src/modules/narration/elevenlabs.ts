/**
 * Cliente mínimo da ElevenLabs (text-to-speech). No plano gratuito a API recusa vozes da biblioteca
 * (402 paid_plan_required): aí usa uma voz padrão (premade) da conta, sempre a mesma para cada voz pedida.
 */
const API = "https://api.elevenlabs.io";

export type Voice = { id: string; name: string };
export type TtsFail = { status: number; detail: string };
export type TtsOk = { buf: Buffer; voice: Voice };

export function elevenLabs(key: string, model = "eleven_multilingual_v2") {
  let premade: Voice[] | null = null;
  const order: string[] = [];

  const tts = async (voiceId: string, text: string): Promise<Buffer | TtsFail> => {
    const res = await fetch(`${API}/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text, model_id: model, language_code: "pt" }),
    });
    if (!res.ok) return { status: res.status, detail: (await res.text().catch(() => "")).slice(0, 200) };
    return Buffer.from(await res.arrayBuffer());
  };

  const fallback = async (voiceId: string): Promise<Voice | null> => {
    if (!premade) {
      const res = await fetch(`${API}/v1/voices`, { headers: { "xi-api-key": key } });
      const data = res.ok ? ((await res.json()) as { voices?: { voice_id: string; name: string; category?: string; labels?: Record<string, string> }[] }) : { voices: [] };
      const all = (data.voices ?? []).filter((v) => v.category === "premade");
      const fem = all.filter((v) => v.labels?.gender === "female");
      premade = (fem.length >= 2 ? fem : all).map((v) => ({ id: v.voice_id, name: v.name.split(" - ")[0] }));
    }
    if (!premade.length) return null;
    if (!order.includes(voiceId)) order.push(voiceId);
    return premade[order.indexOf(voiceId) % premade.length];
  };

  /** Gera com a voz pedida; se o plano não permitir, com a voz padrão equivalente. */
  const speak = async (v: Voice, text: string): Promise<TtsOk | TtsFail> => {
    const r = await tts(v.id, text);
    if (Buffer.isBuffer(r)) return { buf: r, voice: v };
    if (r.status !== 402 || !r.detail.includes("paid_plan_required")) return r;
    const f = await fallback(v.id);
    if (!f) return r;
    const r2 = await tts(f.id, text);
    return Buffer.isBuffer(r2) ? { buf: r2, voice: { id: f.id, name: `${f.name}, provisória no lugar de ${v.name}` } } : r2;
  };

  return { speak };
}
