/**
 * Trilha original do painel de LED da galeria virtual, sintetizada do zero (sem samples nem gravações).
 * Eletrônica sequenciada a 120 BPM em ré menor: 64 compassos = 128 s, feitos para repetir sem emenda.
 * Cada obra fica 16 tempos (8 s) no painel, então a duração é múltipla de 8 s (ver src/components/visita/led-show.ts).
 *
 * Uso: pnpm tsx scripts/render-led-track.ts saida.wav
 *      ffmpeg -i saida.wav -af loudnorm=I=-15:TP=-1.5 -ar 44100 -b:a 160k public/media/galeria/painel-led.mp3
 */
import { writeFileSync } from "node:fs";

const SR = 44100;
const BEAT = SR / 2; // 120 BPM
const BAR = BEAT * 4;
const STEP = BEAT / 4;
const BARS = 64;
const N = BAR * BARS;
const TAIL = SR * 6; // sobra de eco e reverberação, somada ao começo para fechar o ciclo
const LEN = N + TAIL;
const TAU = Math.PI * 2;

type Bus = [Float32Array, Float32Array];
const bus = (): Bus => [new Float32Array(LEN), new Float32Array(LEN)];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

let seed = 20261227;
const rand = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
};
const noise = () => rand() * 2 - 1;

/** Dente de serra com correção polyBLEP (menos aliasing). */
function saw(ph: number, dt: number) {
  let v = 2 * ph - 1;
  if (ph < dt) {
    const x = ph / dt;
    v -= x + x - x * x - 1;
  } else if (ph > 1 - dt) {
    const x = (ph - 1) / dt;
    v -= x * x + x + x + 1;
  }
  return v;
}

/** Filtro de estado variável (TPT): devolve graves e banda. */
class Svf {
  a = 0;
  b = 0;
  low = 0;
  band = 0;
  run(x: number, fc: number, q: number) {
    const g = Math.tan((Math.PI * clamp(fc, 20, SR * 0.42)) / SR);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    const v3 = x - this.b;
    const v1 = a1 * this.a + g * a1 * v3;
    const v2 = this.b + g * a1 * this.a + g * g * a1 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.low = v2;
    this.band = v1 * k;
    return v2;
  }
}

function add(b: Bus, i: number, v: number, pan = 0) {
  if (i < 0 || i >= LEN) return;
  b[0][i] += v * Math.cos(((pan + 1) * Math.PI) / 4) * 1.414;
  b[1][i] += v * Math.sin(((pan + 1) * Math.PI) / 4) * 1.414;
}

/* ---------------------------------------------------------------- partitura */
/** Harmonia de 8 compassos: Dm Dm Gm Gm Bb Bb Am C (fundamental e tríade em MIDI). */
const CHORDS = [
  { root: 38, notes: [62, 65, 69] },
  { root: 38, notes: [62, 65, 69] },
  { root: 43, notes: [62, 67, 70] },
  { root: 43, notes: [62, 67, 70] },
  { root: 34, notes: [62, 65, 70] },
  { root: 34, notes: [62, 65, 70] },
  { root: 33, notes: [60, 64, 69] },
  { root: 36, notes: [60, 64, 67] },
];
/** Oito seções de 8 compassos: o que toca em cada uma. */
const PARTS = [
  { arp: 0.75, bass: 0, kick: 0, snare: 0, hat: 0.6, lead: 0, choir: 0, pad: 0.3 },
  { arp: 0.7, bass: 1, kick: 1, snare: 0, hat: 0.8, lead: 0, choir: 0, pad: 0 },
  { arp: 0.45, bass: 1, kick: 1, snare: 1, hat: 1, lead: 1, choir: 0, pad: 0 },
  { arp: 0.55, bass: 1, kick: 1, snare: 1, hat: 1, lead: 0, choir: 1, pad: 0.2 },
  { arp: 0.35, bass: 0, kick: 0, snare: 0, hat: 0.25, lead: 0, choir: 0.6, pad: 1 },
  { arp: 0.85, bass: 0.8, kick: 1, snare: 0.7, hat: 0.9, lead: 0, choir: 0, pad: 0.5 },
  { arp: 0.5, bass: 1, kick: 1, snare: 1, hat: 1, lead: 2, choir: 0.8, pad: 0.2 },
  { arp: 0.75, bass: 0.7, kick: 0.8, snare: 0, hat: 0.6, lead: 0, choir: 0.3, pad: 0.4 },
];
const part = (bar: number) => PARTS[Math.floor(bar / 8) % PARTS.length];

const BASS = [0, null, 0, 12, null, 0, null, 12, 0, null, 7, null, 12, null, 10, 12];
const ARP = [0, 1, 2, 3, 1, 2, 4, 2, 0, 2, 3, 1, 4, 3, 2, 1];
/** Melodias: [tempo, duração em tempos, nota]. */
const LEAD: Record<number, [number, number, number][]> = {
  1: [
    [0, 3, 69], [3, 1, 72], [4, 2.5, 74], [7, 1, 72], [8, 3, 70], [11, 1, 67], [12, 3.5, 69],
    [16, 2, 77], [18, 2, 74], [20, 3, 70], [23, 1, 72], [24, 2.5, 76], [27, 1, 72], [28, 3.5, 67],
  ],
  2: [
    [0, 1.5, 74], [2, 1.5, 77], [4, 3, 81], [7, 1, 79], [8, 1.5, 79], [10, 1.5, 74], [12, 3.5, 70],
    [16, 1.5, 74], [18, 1.5, 77], [20, 3, 82], [23, 1, 81], [24, 3, 76], [27, 1, 72], [28, 3.5, 79],
  ],
};

/* -------------------------------------------------------------- instrumentos */
const drums = bus();
const bassB = bus();
const arpB = bus();
const leadB = bus();
const choirB = bus();
const padB = bus();
const duck = new Float32Array(LEN).fill(1);

function kick(at: number, g: number) {
  let ph = 0;
  for (let i = 0; i < SR * 0.32; i++) {
    const t = i / SR;
    ph += (46 + 130 * Math.exp(-t * 38)) / SR;
    const v = Math.sin(TAU * ph) * Math.exp(-t * 11) + noise() * Math.exp(-t * 500) * 0.25;
    add(drums, at + i, Math.tanh(v * 1.6) * 0.62 * g);
  }
  for (let i = 0; i < SR * 0.26 && at + i < LEN; i++) duck[at + i] = Math.min(duck[at + i], 1 - 0.55 * g * Math.exp(-(i / SR) * 13));
}
function snare(at: number, g: number) {
  const f = new Svf();
  let ph = 0;
  for (let i = 0; i < SR * 0.24; i++) {
    const t = i / SR;
    ph += (185 + 90 * Math.exp(-t * 60)) / SR;
    f.run(noise(), 2600, 1.1);
    add(drums, at + i, (f.band * 0.75 * Math.exp(-t * 17) + Math.sin(TAU * ph) * 0.3 * Math.exp(-t * 26)) * 0.62 * g, 0.05);
  }
}
/** Chimbal metálico curto: "zap" de ruído com varredura. */
function hat(at: number, g: number, open: boolean, pan: number) {
  const f = new Svf();
  for (let i = 0; i < SR * (open ? 0.16 : 0.05); i++) {
    const t = i / SR;
    const x = noise();
    f.run(x, 7200, 0.8);
    add(drums, at + i, (x - f.low) * Math.exp(-t * (open ? 24 : 85)) * 0.16 * g, pan);
  }
}
/** Laser descendente, no fim das frases. */
function zap(at: number, g: number, pan: number) {
  let ph = 0;
  for (let i = 0; i < SR * 0.3; i++) {
    const t = i / SR;
    ph += (180 + 2400 * Math.exp(-t * 19)) / SR;
    add(arpB, at + i, Math.sin(TAU * ph) * Math.exp(-t * 12) * 0.2 * g, pan);
  }
}
function bassNote(at: number, midi: number, len: number, g: number, open: number) {
  const f = new Svf();
  const dt = hz(midi) / SR;
  let p1 = 0;
  let p2 = 0.3;
  for (let i = 0; i < len + SR * 0.03; i++) {
    const t = i / SR;
    p1 = (p1 + dt) % 1;
    p2 = (p2 + dt * 1.004) % 1;
    const env = Math.min(1, i / 90) * (i < len ? 1 : Math.exp(-(i - len) / (SR * 0.006)));
    const v = f.run((saw(p1, dt) + saw(p2, dt)) * 0.5, 110 + (900 + 1500 * open) * Math.exp(-t * 15), 3.2);
    add(bassB, at + i, Math.tanh(v * 1.5) * env * 0.42 * g);
  }
}
function arpNote(at: number, midi: number, g: number, cut: number, pan: number) {
  const f = new Svf();
  const dt = hz(midi) / SR;
  let p = 0;
  for (let i = 0; i < SR * 0.2; i++) {
    const t = i / SR;
    p = (p + dt) % 1;
    const sq = saw(p, dt) - saw((p + 0.32) % 1, dt);
    add(arpB, at + i, f.run(sq, cut * (0.35 + Math.exp(-t * 16)), 2.6) * Math.min(1, i / 60) * Math.exp(-t * 17) * 0.17 * g, pan);
  }
}
/** Solo monofônico com portamento e vibrato. */
function leadLine(start: number, notes: [number, number, number][], g: number) {
  const f = new Svf();
  let p1 = 0;
  let p2 = 0.5;
  let cur = notes[0][2];
  let env = 0;
  let k = 0;
  for (let i = 0; i < BAR * 8 + SR * 0.4; i++) {
    const b = i / BEAT;
    while (k + 1 < notes.length && notes[k + 1][0] <= b) k++;
    const [on, dur, midi] = notes[k];
    const gate = b >= on && b < on + dur;
    cur += (midi - cur) * 0.0011;
    env += ((gate ? 1 : 0) - env) * (gate ? 0.004 : 0.00035);
    const vib = Math.sin((TAU * 5.2 * i) / SR) * 0.13 * clamp((b - on) / 1.2, 0, 1);
    const dt = hz(cur + vib) / SR;
    p1 = (p1 + dt) % 1;
    p2 = (p2 + dt * 1.0045) % 1;
    const x = (saw(p1, dt) - saw((p1 + 0.5) % 1, dt)) * 0.45 + saw(p2, dt) * 0.35;
    add(leadB, start + i, f.run(x, 900 + 1900 * env, 1.5) * env * 0.23 * g);
  }
}
/** Coro robótico sem palavras: serra passando por formantes que mudam de vogal a cada colcheia. */
const VOWELS = [
  [730, 1090, 2440], // á
  [570, 840, 2410], // ó
  [530, 1840, 2480], // é
  [300, 870, 2240], // u
  [270, 2290, 3010], // i
];
const CHANT = [0, 1, null, 2, 0, null, 3, 4];
function choir(start: number, notes: number[], g: number) {
  notes.forEach((midi, n) => {
    const fs = [new Svf(), new Svf(), new Svf()];
    const fm = [...VOWELS[0]];
    const dt = hz(midi - 12) / SR;
    let p1 = rand();
    let p2 = rand();
    let env = 0;
    for (let i = 0; i < BAR; i++) {
      const c = CHANT[Math.floor(i / (BEAT / 2)) % 8];
      const inStep = (i % (BEAT / 2)) / (BEAT / 2);
      env += ((c !== null && inStep < 0.72 && i < BAR - 1500 ? 1 : 0) - env) * 0.0028;
      p1 = (p1 + dt) % 1;
      p2 = (p2 + dt * 1.006) % 1;
      const x = saw(p1, dt) + saw(p2, dt) + noise() * 0.12;
      let v = 0;
      for (let k = 0; k < 3; k++) {
        if (c !== null) fm[k] += (VOWELS[c][k] - fm[k]) * 0.0009;
        fs[k].run(x, fm[k], 9);
        v += fs[k].band * [1, 0.75, 0.4][k];
      }
      add(choirB, start + i, v * env * 0.2 * g, (n - 1) * 0.55);
    }
  });
}
function pad(start: number, notes: number[], g: number) {
  notes.forEach((midi, n) => {
    const f = new Svf();
    const dt = hz(midi) / SR;
    const ph = [rand(), rand(), rand()];
    const L = BAR * 1.15;
    for (let i = 0; i < L; i++) {
      const env = Math.min(1, i / (SR * 0.5)) * clamp((L - i) / (SR * 0.5), 0, 1);
      let x = 0;
      for (let k = 0; k < 3; k++) {
        const d = dt * (1 + (k - 1) * 0.005);
        ph[k] = (ph[k] + d) % 1;
        x += saw(ph[k], d);
      }
      const lfo = 0.5 + 0.5 * Math.sin((TAU * (start + i)) / (BAR * 8));
      add(padB, start + i, f.run(x / 3, 350 + 1700 * lfo, 1.6) * env * 0.15 * g, (n - 1) * 0.7);
    }
  });
}

/* ------------------------------------------------------------------ arranjo */
for (let bar = 0; bar < BARS; bar++) {
  const at = bar * BAR;
  const P = part(bar);
  const c = CHORDS[bar % 8];
  const phrase = bar % 8;
  // O filtro do arpejo abre e fecha ao longo de 16 compassos.
  const sweep = 0.5 - 0.5 * Math.cos((TAU * bar) / 16);
  const tones = [c.notes[0], c.notes[1], c.notes[2], c.notes[0] + 12, c.notes[1] + 12];
  for (let s = 0; s < 16; s++) {
    const t = at + s * STEP;
    if (P.arp) arpNote(t, tones[ARP[s]], P.arp * (s % 4 === 0 ? 1.15 : 0.9), 700 + 3600 * sweep + s * 40, Math.sin(s * 1.9) * 0.6);
    const b = BASS[s];
    if (P.bass && b !== null) bassNote(t, c.root + b, STEP * (s % 3 === 0 ? 0.85 : 0.6), P.bass, sweep);
    if (P.hat) hat(t, P.hat * (s % 4 === 2 ? 1.1 : s % 2 ? 0.45 : 0.6), s % 4 === 2 && bar % 2 === 1, s % 2 ? 0.3 : -0.3);
    if (P.kick && (s % 4 === 0 || (s === 14 && phrase % 4 === 3))) kick(t, P.kick);
    if (P.snare && (s === 4 || s === 12 || (phrase === 7 && s >= 13))) snare(t, P.snare * (s >= 13 ? 0.6 : 1));
  }
  if (phrase === 7) [10, 13].forEach((s, i) => zap(at + s * STEP, 1, i ? 0.7 : -0.7));
  if (P.choir) choir(at, c.notes, P.choir);
  if (P.pad) pad(at, c.notes, P.pad);
  if (P.lead && phrase === 0) leadLine(at, LEAD[P.lead], 1);
}

/* ------------------------------------------------------------------- efeitos */
/** Phaser estéreo de 6 estágios: o balanço psicodélico do arpejo e do coro. */
function phaser(b: Bus, bars: number, mix: number) {
  b.forEach((ch, side) => {
    const z = new Float32Array(6);
    let fb = 0;
    for (let i = 0; i < LEN; i++) {
      const l = 0.5 + 0.5 * Math.sin((TAU * i) / (BAR * bars) + side * 1.2);
      const w = Math.tan((Math.PI * (250 * 12 ** l)) / SR);
      const a = (w - 1) / (w + 1);
      let x = ch[i] + fb * 0.45;
      for (let k = 0; k < 6; k++) {
        const y = a * x + z[k];
        z[k] = x - a * y;
        x = y;
      }
      fb = x;
      ch[i] = ch[i] * (1 - mix * 0.5) + x * mix * 0.5;
    }
  });
}
/** Eco cruzado entre os lados, em semicolcheias pontuadas. */
function pingPong(b: Bus, steps: number, fb: number, mix: number) {
  const d = Math.round(STEP * steps);
  const l = new Float32Array(LEN);
  const r = new Float32Array(LEN);
  let lp = 0;
  let rp = 0;
  for (let i = 0; i < LEN; i++) {
    const pl = i >= d ? l[i - d] : 0;
    const pr = i >= d ? r[i - d] : 0;
    lp += (pr * fb + (b[0][i] + b[1][i]) * 0.5 - lp) * 0.45;
    rp += (pl * fb - rp) * 0.45;
    l[i] = lp;
    r[i] = rp;
  }
  for (let i = 0; i < LEN; i++) {
    b[0][i] += l[i] * mix;
    b[1][i] += r[i] * mix;
  }
}
/** Reverberação de Schroeder: 4 pentes e 2 passa-tudo por lado. */
function reverb(src: Bus, fb: number): Bus {
  const out = bus();
  [0, 1].forEach((side) => {
    const combs = [1557, 1617, 1491, 1422].map((n) => ({ buf: new Float32Array(n + side * 23), i: 0, lp: 0 }));
    const aps = [556, 341].map((n) => ({ buf: new Float32Array(n + side * 11), i: 0 }));
    for (let i = 0; i < LEN; i++) {
      const x = src[side][i] * 0.25;
      let y = 0;
      for (const c of combs) {
        const v = c.buf[c.i];
        c.lp += (v - c.lp) * 0.6;
        c.buf[c.i] = x + c.lp * fb;
        c.i = (c.i + 1) % c.buf.length;
        y += v;
      }
      for (const a of aps) {
        const v = a.buf[a.i];
        const w = y + v * 0.5;
        a.buf[a.i] = w;
        a.i = (a.i + 1) % a.buf.length;
        y = v - w * 0.5;
      }
      out[side][i] = y;
    }
  });
  return out;
}

phaser(arpB, 4, 0.8);
phaser(choirB, 8, 0.5);
phaser(padB, 2, 0.9);
pingPong(arpB, 3, 0.55, 0.5);
pingPong(leadB, 6, 0.45, 0.4);
pingPong(choirB, 3, 0.3, 0.25);

const send = bus();
for (const s of [0, 1])
  for (let i = 0; i < LEN; i++) send[s][i] = arpB[s][i] * 0.3 + leadB[s][i] * 0.5 + choirB[s][i] * 0.45 + padB[s][i] * 0.7 + drums[s][i] * 0.05;
const wet = reverb(send, 0.86);

const mix: Bus = [new Float32Array(N), new Float32Array(N)];
for (const s of [0, 1])
  for (let i = 0; i < LEN; i++) {
    const v = drums[s][i] + (bassB[s][i] + arpB[s][i] + choirB[s][i] + padB[s][i] + wet[s][i] * 0.8) * duck[i] + leadB[s][i] * (0.6 + 0.4 * duck[i]);
    mix[s][i % N] += v; // a sobra volta para o início: o ciclo não tem emenda
  }

const pcm = Buffer.alloc(44 + N * 4);
pcm.write("RIFF", 0);
pcm.writeUInt32LE(36 + N * 4, 4);
pcm.write("WAVEfmt ", 8);
pcm.writeUInt32LE(16, 16);
pcm.writeUInt16LE(1, 20);
pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(SR, 24);
pcm.writeUInt32LE(SR * 4, 28);
pcm.writeUInt16LE(4, 32);
pcm.writeUInt16LE(16, 34);
pcm.write("data", 36);
pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (const s of [0, 1]) pcm.writeInt16LE(Math.round(Math.tanh(mix[s][i] * 0.8) * 32000), 44 + i * 4 + s * 2);
writeFileSync(process.argv[2] ?? "painel-led.wav", pcm);
