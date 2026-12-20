/**
 * Vozes da ElevenLabs escolhidas pelo autor (2026-12-20). As mesmas da galeria virtual.
 * Narração dos textos do site: Carla; textos longos: Christine (indicação do autor).
 */
export const NARRATION_VOICES = {
  carla: { name: "Carla", id: "mPDAoQyGzxBSkE0OAOKw" },
  christine: { name: "Christine", id: "TOXnXBKJSHqTwwqoWW0D" },
} as const;

/** Acima deste tamanho, o texto é lido pela Christine. */
export const LONG_TEXT_CHARS = 700;

/** Limite por texto para não estourar a cota mensal da ElevenLabs com um só conteúdo. */
export const MAX_NARRATION_CHARS = 6000;

export function narrationVoice(text: string, forced?: string) {
  if (forced) return { id: forced, name: "voz do ambiente" };
  return text.length > LONG_TEXT_CHARS ? NARRATION_VOICES.christine : NARRATION_VOICES.carla;
}
