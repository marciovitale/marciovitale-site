/**
 * Trilhas originais do painel de LED da galeria virtual, sintetizadas do zero (sem samples nem gravações).
 * Cada música tem 64 compassos (256 tempos): 16 obras de 16 tempos (ver src/components/visita/led-show.ts).
 * As partituras estão em led-songs.ts.
 *
 * Uso: pnpm tsx scripts/render-led-track.ts circuito|tubos|veludo|estacao saida.wav
 *      ffmpeg -i saida.wav -af loudnorm=I=-15:TP=-1.5 -ar 44100 -b:a 160k public/media/galeria/<arquivo>.mp3
 */
import { writeFileSync } from "node:fs";
import { SONGS } from "./led-songs";

const [, , name = "", outFile = "painel-led.wav"] = process.argv;
const song = SONGS[name];
if (!song) throw new Error(`Informe a música: ${Object.keys(SONGS).join(", ")}`);

const SR = 44100;
const BEAT = (SR * 60) / song.bpm;
const BAR = BEAT * 4;
const STEP = BEAT / 4;
const BARS = 64;
const N = Math.round(BAR * BARS);
const LEN = N;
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
const part = (bar: number) => song.parts[Math.floor(bar / 8) % song.parts.length];

/* -------------------------------------------------------------- instrumentos */
const drums = bus();
const bassB = bus();
const arpB = bus();
const leadB = bus();
const choirB = bus();
const padB = bus();
const tubeB = bus();
const pluckB = bus();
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
    add(drums, at + i, (x - f.low) * Math.exp(-t * (open ? 24 : 85)) * 0.27 * g, pan);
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
    add(bassB, at + i, (Math.tanh(v * song.bassDrive) * env * 0.42 * g) / Math.sqrt(song.bassDrive / 1.5));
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
    add(arpB, at + i, f.run(sq, cut * (0.35 + Math.exp(-t * 16)), 2.6) * Math.min(1, i / 60) * Math.exp(-t * song.arpDecay) * 0.17 * g, pan);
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
function choir(start: number, notes: number[], g: number) {
  notes.forEach((midi, n) => {
    const fs = [new Svf(), new Svf(), new Svf()];
    const fm = [...VOWELS[0]];
    const dt = hz(midi - 12) / SR;
    let p1 = rand();
    let p2 = rand();
    let env = 0;
    for (let i = 0; i < BAR; i++) {
      const c = song.chant[Math.floor(i / (BEAT / 2)) % 8];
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

/** Tubo de PVC percutido: coluna de ar grave com o estalo da palma na boca do tubo. */
function tube(at: number, midi: number, g: number, pan: number) {
  const f = new Svf();
  let ph = 0;
  const top = hz(midi);
  for (let i = 0; i < SR * 0.42; i++) {
    const t = i / SR;
    ph += (top * (1 + 0.05 * Math.exp(-t * 45))) / SR;
    f.run(noise(), top * 4, 2.5);
    const body = Math.sin(TAU * ph) + 0.42 * Math.sin(TAU * 2 * ph) * Math.exp(-t * 12) + 0.25 * Math.sin(TAU * 3 * ph) * Math.exp(-t * 22);
    add(tubeB, at + i, (body * Math.exp(-t * 8.5) * Math.min(1, i / 40) + f.band * 2 * Math.exp(-t * 70)) * 0.26 * g, pan);
  }
}
/** Tambor grande, com a pele afinada e queda de altura. */
function tom(at: number, k: number, g: number) {
  const base = [62, 84, 112, 148][k];
  let ph = 0;
  for (let i = 0; i < SR * 0.55; i++) {
    const t = i / SR;
    ph += (base * (1 + 0.9 * Math.exp(-t * 28))) / SR;
    const v = Math.sin(TAU * ph) * Math.exp(-t * 6.5) + 0.3 * Math.sin(TAU * 1.59 * ph) * Math.exp(-t * 14) + noise() * 0.35 * Math.exp(-t * 130);
    add(drums, at + i, Math.tanh(v * 1.5) * 0.4 * g, [-0.45, -0.15, 0.2, 0.5][k]);
  }
}
/** Guitarra dedilhada (corda de Karplus-Strong) com trêmulo. */
function twang(at: number, midi: number, g: number, pan: number) {
  const n = SR / hz(midi) - 0.5;
  const size = Math.floor(n);
  const frac = n - size;
  const line = Array.from({ length: size + 1 }, () => noise());
  for (let k = 1; k < line.length; k++) line[k] = (line[k] + line[k - 1]) * 0.5;
  const mean = line.reduce((m, v) => m + v, 0) / line.length; // sem isso a corda deixa um resto de corrente contínua
  for (let k = 0; k < line.length; k++) line[k] -= mean;
  let w = 0;
  let last = 0;
  for (let i = 0; i < SR * 1.6; i++) {
    const v = line[w] * frac + line[(w + 1) % line.length] * (1 - frac);
    line[w] = (v + last) * 0.4985;
    last = v;
    w = (w + 1) % line.length;
    const t = i / SR;
    add(pluckB, at + i, v * (0.82 + 0.18 * Math.sin(TAU * 5.6 * t)) * clamp((1.6 - t) / 0.4, 0, 1) * 0.42 * g, pan);
  }
}
/** Sino metálico em modulação de frequência; curto, vira bipe. */
function bell(at: number, midi: number, dur: number, g: number, pan: number) {
  const f = hz(midi);
  const fade = dur < 1 ? 16 : 2.6;
  for (let i = 0; i < SR * (dur < 1 ? 0.35 : 1.8); i++) {
    const t = i / SR;
    const m = Math.sin(TAU * f * 3.51 * t) * (dur < 1 ? 0.5 : 2.2) * Math.exp(-t * 5);
    add(pluckB, at + i, Math.sin(TAU * f * t + m) * Math.min(1, i / 50) * Math.exp(-t * fade) * 0.13 * g, pan);
  }
}
/** Chapa de metal percutida, no contratempo da caixa. */
function clang(at: number, g: number, pan: number) {
  for (let i = 0; i < SR * 0.5; i++) {
    const t = i / SR;
    let v = 0;
    for (const [f, d] of [[417, 9], [683, 12], [1129, 15], [1873, 21], [2741, 30]]) v += Math.sin(TAU * f * t + 1.3 * Math.sin(TAU * f * 1.41 * t)) * Math.exp(-t * d);
    add(drums, at + i, v * 0.055 * g, pan);
  }
}
/** Voz robótica monofônica: sílabas sem palavras, uma vogal por nota. */
function voxLine(start: number, notes: [number, number, number][], g: number) {
  const fs = [new Svf(), new Svf(), new Svf()];
  const fm = [...VOWELS[0]];
  let p1 = 0;
  let p2 = 0.4;
  let env = 0;
  let k = 0;
  for (let i = 0; i < BAR * 8; i++) {
    const b = i / BEAT;
    while (k + 1 < notes.length && notes[k + 1][0] <= b) k++;
    const [on, dur, midi] = notes[k];
    env += ((b >= on && b < on + dur ? 1 : 0) - env) * 0.003;
    const dt = hz(midi - 12) / SR;
    p1 = (p1 + dt) % 1;
    p2 = (p2 + dt * 2.006) % 1;
    const x = saw(p1, dt) + saw(p2, dt * 2) * 0.6 + noise() * 0.1;
    let v = 0;
    for (let q = 0; q < 3; q++) {
      fm[q] += (VOWELS[[2, 4, 0, 1, 3][k % 5]][q] - fm[q]) * 0.0012;
      fs[q].run(x, fm[q], 10);
      v += fs[q].band * [1, 0.85, 0.5][q];
    }
    add(choirB, start + i, Math.tanh(v * 1.4) * env * 0.62 * g);
  }
}

/* ------------------------------------------------------------------ arranjo */
for (let bar = 0; bar < BARS; bar++) {
  const at = Math.round(bar * BAR);
  const P = part(bar);
  const c = song.chords[bar % 8];
  const phrase = bar % 8;
  const tones = [c.notes[0], c.notes[1], c.notes[2], c.notes[0] + 12, c.notes[1] + 12];
  if (bar === BARS - 1) {
    // Fecho: um acorde no primeiro tempo e o eco se apaga antes da próxima música.
    const i = song.chords[0];
    kick(at, 1);
    bassNote(at, i.root, BEAT, 0.9, 0.6);
    i.notes.forEach((m, n) => bell(at, m + 12, 1, 0.8, (n - 1) * 0.5));
    break;
  }
  // O filtro do arpejo abre e fecha ao longo de 16 compassos.
  const sweep = 0.5 - 0.5 * Math.cos((TAU * bar) / 16);
  for (let s = 0; s < 16; s++) {
    const t = Math.round(bar * BAR + s * STEP);
    const s32 = (bar % 2) * 16 + s;
    if (P.arp) arpNote(t, tones[song.arp[s]], P.arp * (s % 4 === 0 ? 1.15 : 0.9), 700 + 3600 * sweep + s * 40, Math.sin(s * 1.9) * 0.6);
    const b = song.bass[s];
    if (P.bass && b !== null) bassNote(t, c.root + b, STEP * (s % 3 === 0 ? 0.85 : 0.6), P.bass, sweep);
    if (P.hat) hat(t, P.hat * song.hat[s % 4], s % 4 === 2 && bar % 2 === 1, s % 2 ? 0.3 : -0.3);
    if (P.kick && (song.kick.includes(s) || (s === 14 && phrase % 4 === 3))) kick(t, P.kick);
    if (P.snare && (song.snare.includes(s) || (phrase === 7 && s >= 13))) snare(t, P.snare * (s >= 13 ? 0.6 : 1));
    if (P.clang && s === (bar % 2 ? 10 : 12)) clang(t, P.clang, bar % 2 ? 0.5 : -0.4);
    const tb = song.tubes?.[s32];
    // Os tubos seguem o baixo quando a harmonia sai do centro.
    if (P.tubes && tb) tube(t, tb + (phrase === 3 ? -2 : phrase === 6 ? -4 : phrase === 7 ? -5 : 0), P.tubes * (s % 4 === 0 ? 1.1 : 0.85), Math.sin(tb * 1.7) * 0.55);
    const tm = song.toms?.[s32];
    if (P.toms && tm !== null && tm !== undefined) tom(t, tm, P.toms);
    const tw = song.twang?.[s32];
    if (P.twang && tw !== null && tw !== undefined) twang(t, tones[tw] - (tw === 0 ? 12 : 0), P.twang, tw % 2 ? 0.35 : -0.35);
  }
  if (phrase === 7) [10, 13].forEach((s, i) => zap(Math.round(bar * BAR + s * STEP), 1, i ? 0.7 : -0.7));
  if (P.choir) choir(at, c.notes, P.choir);
  if (P.pad) pad(at, c.notes, P.pad);
  if (phrase === 0) {
    if (P.lead) leadLine(at, song.lead[P.lead], 1);
    if (P.vox && song.vox) voxLine(at, song.vox, P.vox);
    if (P.bells) song.bells?.forEach(([b, d, m], k) => bell(Math.round(at + b * BEAT), m, d, P.bells!, k % 2 ? 0.6 : -0.6));
  }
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
pingPong(pluckB, 3, 0.45, 0.4);
pingPong(tubeB, 3, 0.25, 0.18);

const send = bus();
for (const s of [0, 1])
  for (let i = 0; i < LEN; i++) send[s][i] = arpB[s][i] * 0.3 + leadB[s][i] * 0.5 + choirB[s][i] * 0.45 + padB[s][i] * 0.7 + pluckB[s][i] * 0.6 + tubeB[s][i] * 0.22 + drums[s][i] * 0.07;
const wet = reverb(send, 0.86);

const mix: Bus = [new Float32Array(N), new Float32Array(N)];
for (const s of [0, 1])
  for (let i = 0; i < LEN; i++) {
    const v = drums[s][i] + (bassB[s][i] + arpB[s][i] + choirB[s][i] + padB[s][i] + pluckB[s][i] + wet[s][i] * 0.8) * duck[i] + leadB[s][i] * (0.6 + 0.4 * duck[i]) + tubeB[s][i] * (0.7 + 0.3 * duck[i]);
    mix[s][i] = v * Math.min(1, (N - i) / (SR * 0.6));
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
writeFileSync(outFile, pcm);
