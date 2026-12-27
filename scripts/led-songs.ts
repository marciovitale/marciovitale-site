/** Partituras originais do painel de LED. O motor que as toca está em render-led-track.ts. */

export type Chord = { root: number; notes: [number, number, number] };
/** Volume de cada instrumento numa seção de 8 compassos (0 ou ausente = calado). */
export type Part = Partial<Record<"arp" | "bass" | "kick" | "snare" | "hat" | "lead" | "choir" | "pad" | "tubes" | "toms" | "bells" | "vox" | "twang" | "clang", number>>;
type Line = [beat: number, dur: number, midi: number][];

export type Song = {
  file: string;
  bpm: number;
  /** harmonia de 8 compassos */
  chords: Chord[];
  /** oito seções de 8 compassos */
  parts: Part[];
  /** 16 semicolcheias: intervalo sobre a fundamental, ou pausa */
  bass: (number | null)[];
  bassDrive: number;
  arp: number[];
  arpDecay: number;
  kick: number[];
  snare: number[];
  /** peso dos chimbais por posição no tempo */
  hat: [number, number, number, number];
  chant: (number | null)[];
  /** melodias de 8 compassos do solo; o número da seção escolhe qual */
  lead: Record<number, Line>;
  /** tubos percutidos: 32 semicolcheias em notas MIDI */
  tubes?: (number | null)[];
  /** tambores graves: 32 semicolcheias, 0 a 3 do mais grave ao mais agudo */
  toms?: (number | null)[];
  /** guitarra dedilhada: 32 semicolcheias em graus do acorde */
  twang?: (number | null)[];
  bells?: Line;
  /** voz robótica sem palavras */
  vox?: Line;
};

const _ = null;

/** 1. Ré menor, 120 BPM: sequenciador constante e coro de vogais. */
const circuito: Song = {
  file: "painel-led",
  bpm: 120,
  chords: [
    { root: 38, notes: [62, 65, 69] },
    { root: 38, notes: [62, 65, 69] },
    { root: 43, notes: [62, 67, 70] },
    { root: 43, notes: [62, 67, 70] },
    { root: 34, notes: [62, 65, 70] },
    { root: 34, notes: [62, 65, 70] },
    { root: 33, notes: [60, 64, 69] },
    { root: 36, notes: [60, 64, 67] },
  ],
  parts: [
    { arp: 0.75, hat: 0.6, pad: 0.3 },
    { arp: 0.7, bass: 1, kick: 1, hat: 0.8 },
    { arp: 0.45, bass: 1, kick: 1, snare: 1, hat: 1, lead: 1 },
    { arp: 0.55, bass: 1, kick: 1, snare: 1, hat: 1, choir: 1, pad: 0.2 },
    { arp: 0.35, hat: 0.25, choir: 0.6, pad: 1 },
    { arp: 0.85, bass: 0.8, kick: 1, snare: 0.7, hat: 0.9, pad: 0.5 },
    { arp: 0.5, bass: 1, kick: 1, snare: 1, hat: 1, lead: 2, choir: 0.8, pad: 0.2 },
    { arp: 0.75, bass: 0.7, kick: 0.8, hat: 0.6, choir: 0.3, pad: 0.4 },
  ],
  bass: [0, _, 0, 12, _, 0, _, 12, 0, _, 7, _, 12, _, 10, 12],
  bassDrive: 1.5,
  arp: [0, 1, 2, 3, 1, 2, 4, 2, 0, 2, 3, 1, 4, 3, 2, 1],
  arpDecay: 17,
  kick: [0, 4, 8, 12],
  snare: [4, 12],
  hat: [0.6, 0.45, 1.1, 0.45],
  chant: [0, 1, _, 2, 0, _, 3, 4],
  lead: {
    1: [
      [0, 3, 69], [3, 1, 72], [4, 2.5, 74], [7, 1, 72], [8, 3, 70], [11, 1, 67], [12, 3.5, 69],
      [16, 2, 77], [18, 2, 74], [20, 3, 70], [23, 1, 72], [24, 2.5, 76], [27, 1, 72], [28, 3.5, 67],
    ],
    2: [
      [0, 1.5, 74], [2, 1.5, 77], [4, 3, 81], [7, 1, 79], [8, 1.5, 79], [10, 1.5, 74], [12, 3.5, 70],
      [16, 1.5, 74], [18, 1.5, 77], [20, 3, 82], [23, 1, 81], [24, 3, 76], [27, 1, 72], [28, 3.5, 79],
    ],
  },
};

/** 2. Mi menor, 126 BPM: percussão tribal de tubos e tambores, baixo saturado. */
const tubos: Song = {
  file: "painel-led-2",
  bpm: 126,
  chords: [
    { root: 40, notes: [59, 64, 67] },
    { root: 40, notes: [59, 64, 67] },
    { root: 40, notes: [59, 64, 66] },
    { root: 38, notes: [57, 62, 66] },
    { root: 40, notes: [59, 64, 67] },
    { root: 40, notes: [59, 64, 67] },
    { root: 36, notes: [60, 64, 67] },
    { root: 35, notes: [59, 62, 66] },
  ],
  parts: [
    { tubes: 1 },
    { tubes: 1, toms: 0.8, kick: 0.8, hat: 0.4 },
    { tubes: 0.9, toms: 1, kick: 1, snare: 0.8, bass: 1, hat: 0.6 },
    { tubes: 0.7, toms: 0.8, kick: 1, snare: 1, bass: 1, hat: 1, lead: 1, arp: 0.5 },
    { tubes: 0.8, pad: 0.9, choir: 0.35, toms: 0.4 },
    { tubes: 1, toms: 1, kick: 1, bass: 0.8, hat: 0.8, arp: 0.8 },
    { tubes: 0.8, toms: 1, kick: 1, snare: 1, bass: 1, hat: 0.9, lead: 2, choir: 0.7, arp: 0.55 },
    { tubes: 1, toms: 1, kick: 0.9, bass: 0.7, hat: 0.4 },
  ],
  bass: [0, _, _, 0, _, _, 0, _, 0, _, 3, _, _, 5, _, 7],
  bassDrive: 3.2,
  arp: [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 4, 2, 3, 2],
  arpDecay: 24,
  kick: [0, 6, 8, 14],
  snare: [4, 12],
  hat: [0.7, 0.3, 0.9, 0.5],
  chant: [1, _, 1, 3, _, 1, 0, _],
  tubes: [
    52, _, 59, 52, _, 55, _, 59, 64, _, 52, 57, _, 55, 52, _,
    52, _, 59, 52, _, 62, _, 59, 64, 62, _, 59, 57, _, 55, 50,
  ],
  toms: [
    0, _, _, 1, _, _, 0, _, _, 2, _, 1, _, _, 3, _,
    0, _, _, 1, _, _, 0, _, 2, _, 2, 1, _, 3, 2, 1,
  ],
  lead: {
    1: [
      [0, 1, 71], [1.5, 1, 74], [3, 4, 76], [8, 1, 78], [9.5, 1, 76], [11, 1, 74], [12, 3.5, 69],
      [16, 1, 71], [17.5, 1, 74], [19, 4, 79], [24, 2, 76], [26, 2, 72], [28, 3.5, 71],
    ],
    2: [
      [0, 3, 83], [3, 1, 81], [4, 3.5, 79], [8, 3, 78], [11, 1, 76], [12, 3.5, 74],
      [16, 1, 76], [17, 1, 79], [18, 5, 83], [24, 3, 84], [27, 1, 83], [28, 3.5, 78],
    ],
  },
};

/** 3. Fá sustenido menor, 108 BPM: sombria, guitarra dedilhada, metal percutido e sinos. */
const veludo: Song = {
  file: "painel-led-3",
  bpm: 108,
  chords: [
    { root: 42, notes: [57, 61, 66] },
    { root: 42, notes: [57, 61, 66] },
    { root: 38, notes: [57, 62, 66] },
    { root: 38, notes: [57, 62, 66] },
    { root: 35, notes: [59, 62, 66] },
    { root: 35, notes: [59, 62, 66] },
    { root: 37, notes: [56, 61, 64] },
    { root: 40, notes: [56, 59, 64] },
  ],
  parts: [
    { twang: 0.9, pad: 0.6 },
    { twang: 0.8, bass: 0.9, kick: 0.9, hat: 0.4, pad: 0.35 },
    { twang: 0.55, bass: 1, kick: 1, snare: 1, clang: 0.6, hat: 0.7, pad: 0.35 },
    { bass: 1, kick: 1, snare: 1, clang: 0.7, hat: 0.8, lead: 1, pad: 0.45 },
    { twang: 0.8, bells: 1, pad: 1, choir: 0.35 },
    { twang: 0.6, bass: 1, kick: 1, snare: 0.8, clang: 0.8, hat: 0.7, arp: 0.35, bells: 0.5 },
    { bass: 1, kick: 1, snare: 1, clang: 0.7, hat: 0.9, lead: 2, arp: 0.4, pad: 0.5, choir: 0.5 },
    { twang: 0.9, bass: 0.7, kick: 0.8, bells: 0.8, pad: 0.7 },
  ],
  bass: [0, _, 0, _, _, 0, 12, _, 0, _, _, 0, 10, _, 7, _],
  bassDrive: 1.9,
  arp: [0, 1, 2, 1, 3, 1, 2, 0, 4, 2, 3, 1, 2, 1, 0, 2],
  arpDecay: 13,
  kick: [0, 7, 8],
  snare: [4, 12],
  hat: [0.4, 0.2, 1, 0.3],
  chant: [3, _, 3, 1, _, 3, 0, _],
  twang: [
    0, _, _, 1, _, _, 2, _, _, 1, _, _, 3, _, 2, _,
    0, _, _, 1, _, _, 2, _, 4, _, _, 3, _, _, 1, _,
  ],
  bells: [
    [0, 2, 78], [3, 1, 81], [6, 2, 85], [10, 2, 81], [14, 2, 78],
    [16, 2, 83], [19, 1, 81], [22, 2, 78], [26, 2, 80], [30, 2, 76],
  ],
  lead: {
    1: [
      [0, 3, 66], [3, 1, 68], [4, 3.5, 69], [8, 2, 69], [10, 2, 66], [12, 3.5, 62],
      [16, 3, 66], [19, 1, 69], [20, 3.5, 71], [24, 3, 68], [27, 1, 64], [28, 3.5, 64],
    ],
    2: [
      [0, 2, 73], [2, 2, 69], [4, 3.5, 66], [8, 2, 74], [10, 2, 69], [12, 3.5, 66],
      [16, 1, 71], [17, 1, 73], [18, 5.5, 74], [24, 3, 73], [27, 1, 71], [28, 3.5, 68],
    ],
  },
};

/** 4. Dó menor, 114 BPM: motor reto, bipes e voz robótica sem palavras. */
const estacao: Song = {
  file: "painel-led-4",
  bpm: 114,
  chords: [
    { root: 36, notes: [60, 63, 67] },
    { root: 36, notes: [60, 63, 67] },
    { root: 36, notes: [60, 63, 68] },
    { root: 36, notes: [60, 65, 68] },
    { root: 41, notes: [60, 65, 68] },
    { root: 41, notes: [60, 63, 68] },
    { root: 43, notes: [59, 62, 67] },
    { root: 43, notes: [58, 62, 67] },
  ],
  parts: [
    { bass: 0.9, hat: 0.5 },
    { bass: 1, kick: 1, hat: 0.7, bells: 0.5 },
    { bass: 1, kick: 1, snare: 0.9, hat: 0.9, vox: 1 },
    { bass: 1, kick: 1, snare: 1, hat: 1, arp: 0.6, bells: 0.6 },
    { arp: 0.6, vox: 0.9, pad: 0.9 },
    { arp: 0.6, bass: 1, kick: 1, snare: 0.8, hat: 0.9, lead: 1 },
    { bass: 1, kick: 1, snare: 1, hat: 1, vox: 1, lead: 2, arp: 0.35, pad: 0.3 },
    { bass: 0.9, kick: 0.9, hat: 0.6, bells: 0.7, arp: 0.4 },
  ],
  bass: [0, _, 0, _, 12, _, 0, _, 0, _, 0, 7, 12, _, 10, _],
  bassDrive: 1.3,
  arp: [0, 3, 1, 3, 2, 3, 1, 3, 0, 4, 1, 4, 2, 4, 3, 1],
  arpDecay: 28,
  kick: [0, 4, 8, 12],
  snare: [4, 12],
  hat: [0.3, 0.6, 1, 0.6],
  chant: [0, _, 2, _, 4, _, 1, _],
  bells: [
    [0.5, 0.5, 84], [1.5, 0.5, 87], [3.5, 0.5, 91], [8.5, 0.5, 84], [9.5, 0.5, 92], [11, 0.5, 87],
    [16.5, 0.5, 84], [17.5, 0.5, 89], [19.5, 0.5, 92], [24.5, 0.5, 86], [25.5, 0.5, 91], [29, 0.5, 83],
  ],
  vox: [
    [0, 0.75, 60], [1, 0.75, 60], [2, 1.5, 63], [4, 0.75, 62], [5, 2, 60],
    [8, 0.75, 60], [9, 0.75, 60], [10, 1.5, 68], [12, 0.75, 67], [13, 2, 65],
    [16, 0.75, 65], [17, 0.75, 65], [18, 1.5, 68], [20, 0.75, 67], [21, 2, 63],
    [24, 0.75, 62], [25, 0.75, 62], [26, 1.5, 67], [28, 0.75, 65], [29, 2, 62],
  ],
  lead: {
    1: [
      [0, 2, 75], [2, 1, 74], [3, 1, 72], [4, 3.5, 67], [8, 2, 80], [10, 1, 79], [11, 1, 77], [12, 3.5, 72],
      [16, 2, 77], [18, 1, 75], [19, 1, 72], [20, 3.5, 68], [24, 2, 74], [26, 2, 71], [28, 3.5, 67],
    ],
    2: [
      [2.5, 1, 79], [3.5, 0.5, 80], [6, 1.5, 79], [10.5, 1, 80], [11.5, 0.5, 82], [14, 1.5, 84],
      [18.5, 1, 84], [19.5, 0.5, 82], [22, 1.5, 80], [26.5, 1, 79], [27.5, 0.5, 77], [30, 1.5, 74],
    ],
  },
};

export const SONGS: Record<string, Song> = { circuito, tubos, veludo, estacao };
