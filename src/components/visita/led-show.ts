import type { LedWork } from "@/modules/visita/types";

/** Tempo do espetáculo, amarrado à trilha (scripts/render-led-track.ts): 120 BPM, 16 tempos por obra. */
export const BEATS_PER_SEC = 2;
export const WORK_BEATS = 16;
export const WORK_SEC = WORK_BEATS / BEATS_PER_SEC;
export const TRACK_SEC = 128;
export const TRACK_URL = "/media/galeria/painel-led.mp3";
/** Quantidade de efeitos psicodélicos do shader (ver Led.tsx). */
export const MODES = 4;

/** A obra entra (2 tempos), fica inteira e sem alteração (9 tempos) e se dissolve em padrões (5 tempos). */
export function phase(t: number): { index: number; beat: number; enter: number; wild: number } {
  const beat = t * BEATS_PER_SEC;
  const index = Math.floor(beat / WORK_BEATS);
  const b = beat - index * WORK_BEATS;
  const ramp = (a: number, z: number) => Math.max(0, Math.min(1, (b - a) / (z - a)));
  return { index, beat, enter: ramp(0, 2), wild: ramp(11, 13) };
}

function shuffled<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Uma volta completa em ordem aleatória. Com várias coleções, sorteia uma obra de cada por vez,
 * para as coleções grandes não esconderem as pequenas.
 */
export function shuffleWorks(works: LedWork[], rand: () => number = Math.random): LedWork[] {
  const groups = new Map<string, LedWork[]>();
  for (const w of works) groups.set(w.collection, [...(groups.get(w.collection) ?? []), w]);
  const queues = [...groups.values()].map((g) => shuffled(g, rand));
  const out: LedWork[] = [];
  while (out.length < works.length) for (const q of shuffled(queues, rand)) if (q.length) out.push(q.pop()!);
  return out;
}

/** Sequência sem fim: cada volta é um novo sorteio, sem repetir a última obra em seguida. */
export class Playlist {
  private order: LedWork[] = [];
  constructor(
    private works: LedWork[],
    private rand: () => number = Math.random,
  ) {}
  at(i: number): LedWork | null {
    if (!this.works.length) return null;
    while (this.order.length <= i) {
      const next = shuffleWorks(this.works, this.rand);
      const last = this.order[this.order.length - 1];
      if (last && next.length > 1 && next[0].url === last.url) next.push(next.shift()!);
      this.order.push(...next);
    }
    return this.order[i];
  }
}

/** Estado mutável lido a cada quadro pela cena 3D; a interface React só o altera. */
export type LedShow = {
  /** muda a cada escolha do visitante: reinicia as imagens */
  id: number;
  list: Playlist | null;
  heading: string;
  t: number;
  playing: boolean;
  audio: HTMLAudioElement | null;
};
export const makeShow = (): LedShow => ({ id: 0, list: null, heading: "", t: 0, playing: true, audio: null });

/** Avança o relógio. Com som, segue a música; se os dois se afastam demais, a música é que se ajusta. */
export function tick(s: LedShow, dt: number) {
  if (!s.playing) return;
  s.t += Math.min(dt, 0.25);
  const a = s.audio;
  if (!a || a.paused || a.readyState < 3 || a.seeking) return;
  let drift = (a.currentTime - s.t) % TRACK_SEC;
  if (drift > TRACK_SEC / 2) drift -= TRACK_SEC;
  if (drift < -TRACK_SEC / 2) drift += TRACK_SEC;
  if (Math.abs(drift) > 0.6) a.currentTime = s.t % TRACK_SEC;
  else s.t += drift * 0.08;
}

/** Imagem reduzida pelo otimizador do site: 1080 px bastam para o painel e poupam o celular. */
export const ledImage = (url: string) => `/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75`;
