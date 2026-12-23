/**
 * Vozes da ElevenLabs escolhidas pelo autor (2026-12-20), alternadas pelos andares.
 * Sem "server-only": o script de geração de áudio também lê este arquivo.
 */
export const VOICES = {
  carla: { name: "Carla", id: "mPDAoQyGzxBSkE0OAOKw" },
  rafaella: { name: "Rafaella", id: "J7YJHN3HA03m6jg4lzBk" },
  isabela: { name: "Isabela", id: "Pxxu743NJcLUqO1QxfD6" },
  /** Indicada pelo autor especialmente para textos longos. */
  christine: { name: "Christine", id: "TOXnXBKJSHqTwwqoWW0D" },
} as const;

/** Acima deste tamanho, o texto é lido pela Christine. */
export const LONG_TEXT_CHARS = 700;

export type VoiceKey = keyof typeof VOICES;

/** Ordem do prédio, do térreo ao terraço; a voz alterna a cada andar. */
const ORDER = ["terreo", "destaques", "musica", "palavras", "gestao", "terraco"] as const;
const CYCLE: VoiceKey[] = ["carla", "rafaella", "isabela"];

export function floorVoice(slug: string): (typeof VOICES)[VoiceKey] {
  const i = Math.max(0, ORDER.indexOf(slug as (typeof ORDER)[number]));
  return VOICES[CYCLE[i % CYCLE.length]];
}

/** Texto falado na chegada a cada andar (só fatos de navegação, nada sobre as obras). */
export const FLOOR_INTRO: Record<string, string> = {
  terreo: "Boas-vindas à galeria de Marcio Vitale. Você está no térreo, o lobby. Use o elevador para visitar os andares.",
  destaques: "Primeiro pavimento: obras em destaque, uma seleção curatorial do acervo. No fim do corredor, o salão dos totens guarda obras só para apreciação.",
  colecoes: "Mezanino: o salão das coleções. Cada portal leva à sala de uma coleção. Escolha qual visitar.",
  musica: "Segundo pavimento: música e composição. Cada álbum está na parede, com player, letras e links para seguir.",
  palavras: "Terceiro pavimento: palavras. Livros, poesias e pensamentos.",
  gestao: "Quarto pavimento: gestão e liderança, com os serviços de Marcio Vitale e da AI2 Company.",
  terraco: "Terraço: eventos e redes. Aqui estão a agenda e os perfis oficiais.",
};

/** Marcador do áudio de boas-vindas no campo assets.source_locator. */
export const introLocator = (slug: string, voiceId: string) => `floor-intro:${slug}:${voiceId}`;
