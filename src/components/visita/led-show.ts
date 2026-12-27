import type { LedWork } from "@/modules/visita/types";

/** Tempo do espetáculo, em segundos a 120 BPM: 16 tempos por obra. Cada música o acelera ou freia pelo seu andamento. */
export const BEATS_PER_SEC = 2;
export const WORK_BEATS = 16;
export const WORK_SEC = WORK_BEATS / BEATS_PER_SEC;
/** Toda música tem 256 tempos (scripts/led-songs.ts): 16 obras. */
export const TRACK_SEC = 128;
export const TRACKS = [
  { title: "Circuito Vermelho", url: "/media/galeria/painel-led.mp3", bpm: 120 },
  { title: "Tubos e Tambores", url: "/media/galeria/painel-led-2.mp3", bpm: 126 },
  { title: "Veludo Elétrico", url: "/media/galeria/painel-led-3.mp3", bpm: 108 },
  { title: "Estação Noturna", url: "/media/galeria/painel-led-4.mp3", bpm: 114 },
];
/** Efeitos psicodélicos, na ordem dos modos do shader (ver Led.tsx). */
export const EFFECTS = ["Caleidoscópio", "Túnel", "Mosaico", "Ondas", "Tinta líquida", "Espiral infinita", "Fractal", "Interferência", "Prismas", "Contorno neon", "Bolhas de lava", "Colmeia"];

/** A obra entra (3 tempos), fica inteira e sem alteração (6 tempos) e se dissolve em padrões (7 tempos). */
export function phase(t: number): { index: number; beat: number; enter: number; wild: number } {
  const beat = t * BEATS_PER_SEC;
  const index = Math.floor(beat / WORK_BEATS);
  const b = beat - index * WORK_BEATS;
  const ramp = (a: number, z: number) => Math.max(0, Math.min(1, (b - a) / (z - a)));
  return { index, beat, enter: ramp(0.5, 3), wild: ramp(9, 11) };
}

/** Efeito de cada obra: todos passam uma vez antes de repetir, em ordem que muda a cada volta. */
export function effectAt(index: number, fixed: number | null): number {
  if (fixed !== null) return fixed;
  const n = EFFECTS.length;
  const i = Math.max(0, index);
  const lap = Math.floor(i / n);
  return ((i % n) * [5, 7, 11][lap % 3] + lap * 4) % n;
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
  /** música da vez e o instante do relógio em que ela começou */
  track: number;
  base: number;
  /** efeito escolhido pelo visitante, ou nulo para alternar */
  effect: number | null;
};
export const makeShow = (): LedShow => ({ id: 0, list: null, heading: "", t: 0, playing: true, audio: null, track: 0, base: 0, effect: null });

const rate = (s: LedShow) => TRACKS[s.track].bpm / (BEATS_PER_SEC * 60);
/** Posição na música, em segundos, que corresponde ao relógio do painel. */
export const audioTime = (s: LedShow) => (((s.t - s.base) % TRACK_SEC) + TRACK_SEC) % TRACK_SEC / rate(s);

/** Passa para outra música no início de uma obra, para imagem e som andarem juntos. */
export function changeTrack(s: LedShow, track: number) {
  s.track = ((track % TRACKS.length) + TRACKS.length) % TRACKS.length;
  s.t = Math.round(s.t / WORK_SEC) * WORK_SEC;
  s.base = s.t;
}

/** Avança o relógio. Com som, segue a música; se os dois se afastam demais, a música é que se ajusta. */
export function tick(s: LedShow, dt: number) {
  if (!s.playing) return;
  s.t += Math.min(dt, 0.25) * rate(s);
  const a = s.audio;
  if (!a || a.paused || a.ended || a.readyState < 3 || a.seeking) return;
  let drift = (a.currentTime - audioTime(s)) * rate(s);
  if (drift > TRACK_SEC / 2) drift -= TRACK_SEC;
  if (drift < -TRACK_SEC / 2) drift += TRACK_SEC;
  if (Math.abs(drift) > 0.6) a.currentTime = audioTime(s);
  else s.t += drift * 0.08;
}

/** Imagem reduzida pelo otimizador do site: 1080 px bastam para o painel e poupam o celular. */
export const ledImage = (url: string) => `/_next/image?url=${encodeURIComponent(url)}&w=1080&q=75`;
