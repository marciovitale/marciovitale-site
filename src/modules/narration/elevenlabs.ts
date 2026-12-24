/**
 * Cliente mínimo da ElevenLabs (text-to-speech). No plano gratuito a API recusa vozes da biblioteca
 * (402 paid_plan_required): aí usa uma voz padrão (premade) da conta, sempre a mesma para cada voz pedida.
 */
const API = "https://api.elevenlabs.io";

export type Voice = { id: string; name: string };
export type TtsFail = { status: number; detail: string };
export type TtsOk = { buf: Buffer; voice: Voice };
export type Plan = { tier: string; remaining: number; limit: number; resetsAt: Date | null };

/** Falha que vale para qualquer texto (chave, plano, cota): não adianta tentar o próximo. */
export const isAccountFailure = (r: TtsFail) => [401, 402, 429].includes(r.status);

/** Motivo legível no CMS e no log. Cota esgotada chega como 401, então é checada antes da chave. */
export function failureReason(r: TtsFail): string {
  if (/quota/i.test(r.detail)) return "créditos da ElevenLabs esgotados neste mês";
  if (r.status === 401) return "chave da ElevenLabs recusada";
  if (r.status === 402) return "plano da ElevenLabs insuficiente";
  if (r.status === 429) return "limite de uso da ElevenLabs, tente mais tarde";
  return `erro da ElevenLabs (${r.status})`;
}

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

  /**
   * Gera com a voz pedida; se o plano não permitir, com a voz padrão equivalente.
   * Em plano pago use `fallbackVoice: false`: cair na voz provisória ali faria o texto ser refeito (e cobrado) a cada rotina.
   */
  const speak = async (v: Voice, text: string, { fallbackVoice = true } = {}): Promise<TtsOk | TtsFail> => {
    const r = await tts(v.id, text);
    if (Buffer.isBuffer(r)) return { buf: r, voice: v };
    if (!fallbackVoice || r.status !== 402 || !r.detail.includes("paid_plan_required")) return r;
    const f = await fallback(v.id);
    if (!f) return r;
    const r2 = await tts(f.id, text);
    return Buffer.isBuffer(r2) ? { buf: r2, voice: { id: f.id, name: `${f.name}, provisória no lugar de ${v.name}` } } : r2;
  };

  /** Plano e créditos restantes; null quando a chave não tem permissão de leitura da conta. */
  const plan = async (): Promise<Plan | null> => {
    const res = await fetch(`${API}/v1/user/subscription`, { headers: { "xi-api-key": key } }).catch(() => null);
    if (!res?.ok) return null;
    const s = (await res.json()) as { tier?: string; character_count?: number; character_limit?: number; next_character_count_reset_unix?: number | null };
    const limit = s.character_limit ?? 0;
    return { tier: s.tier ?? "free", limit, remaining: Math.max(0, limit - (s.character_count ?? 0)), resetsAt: s.next_character_count_reset_unix ? new Date(s.next_character_count_reset_unix * 1000) : null };
  };

  /** A conta fala com as vozes escolhidas? Sem permissão de ler o plano, testa com uma palavra (custo mínimo). */
  const isPaid = async (v: Voice): Promise<boolean> => {
    const p = await plan();
    return p ? p.tier !== "free" : Buffer.isBuffer(await tts(v.id, "Olá."));
  };

  return { speak, plan, isPaid };
}
