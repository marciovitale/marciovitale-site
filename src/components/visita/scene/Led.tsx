"use client";
/* eslint-disable react-hooks/immutability -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { LedWork } from "@/modules/visita/types";
import { effectAt, ledImage, phase, tick, type LedShow } from "../led-show";
import type { Placed } from "./layout";
import type { Ctl } from "./World";
import { lightPoolTexture, wrap } from "./textures";

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

/**
 * Motion graphic do painel. A obra aparece inteira e com as cores originais na maior parte do tempo;
 * os doze efeitos (EFFECTS, em led-show.ts) são feitos com a própria imagem dela.
 * Sem piscadas: o pulso da música muda a luz em poucos por cento.
 */
const FS = `
uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tText;
uniform float arA, arB, hasA, hasB, uTime, uBeat, uEnter, uWild, uModeA, uModeB, uAspect, uCompact, uReduce, uTextAr;
varying vec2 vUv;
const float TAU = 6.2831853;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 mirror(vec2 p){ return abs(mod(p, 2.0) - 1.0); }
vec3 hue(vec3 c, float a){ vec3 k = vec3(0.57735); float s = sin(a), o = cos(a); return max(vec3(0.0), c*o + cross(k,c)*s + k*dot(k,c)*(1.0-o)); }
float src = 1.0; // de que obra o padrão é feito: 0 = a que sai, 1 = a atual
/* Lê a obra num nível de detalhe fixo: as dobras dos padrões não têm derivada contínua. */
float lod = 1.0;
vec3 tap(vec2 p){
  vec2 q = mirror(p);
  if (src < 0.5) return hasA > 0.5 ? textureLod(tA, q, lod).rgb : vec3(0.05, 0.0, 0.01);
  return hasB > 0.5 ? textureLod(tB, q, lod).rgb : vec3(0.05, 0.0, 0.01);
}
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
vec3 acid(float x){ return 0.5 + 0.5 * cos(TAU * (x + vec3(0.0, 0.33, 0.67))); }
vec3 vivid(vec3 c, float k){ return max(vec3(0.0), mix(vec3(lum(c)), c, k)); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot(0.6) * p * 2.03 + 3.1; a *= 0.5; } return v; }

vec3 raw(vec2 p, float mode){
  float ar = src < 0.5 ? arA : arB;
  float pulse = exp(-3.0 * fract(uBeat));
  float slow = uTime * 0.11;
  vec2 fit = vec2(1.0 / ar, 1.0);
  if (mode < 0.5) {
    // caleidoscópio duplo: o miolo gira ao contrário da borda
    float r = length(p), a = atan(p.y, p.x), side = step(0.42 + 0.05 * sin(slow * 4.0), r);
    float s = TAU / mix(12.0, 8.0, side);
    a = abs(mod(a + mix(-slow * 2.0, slow * 1.4, side), s) - s * 0.5);
    vec2 q = r * vec2(cos(a), sin(a)) * (1.0 + 0.35 * sin(slow * 3.0)) + vec2(slow * 0.9, 0.1);
    return hue(vivid(tap(q * fit * 1.4), 1.5), slow * 5.0 + r * 4.0);
  }
  if (mode < 1.5) {
    // túnel que avança no compasso, torcido
    float r = max(length(p * vec2(0.8, 1.0)), 0.04), a = atan(p.y, p.x) / TAU;
    float z = 0.32 / r;
    vec3 c = tap(vec2(a * 6.0 + z * 0.35 * sin(slow * 3.0), z + uTime * 0.5 + pulse * 0.04));
    return hue(vivid(c, 1.5), z * 1.6 - uTime * 0.8) * smoothstep(0.02, 0.32, r) * 1.2;
  }
  if (mode < 2.5) {
    // mosaico: a obra repetida, com casas acesas em sequência
    vec2 g = vec2(8.0, 4.0), c = vec2(p.x / uAspect + 0.5, p.y + 0.5) * g;
    vec2 id = floor(c), f = fract(c);
    float on = step(0.72, hash(id + mod(floor(uBeat), 32.0) * 0.37));
    vec2 q = rot(floor(hash(id + 7.0) * 4.0) * TAU / 4.0 + 0.4 * sin(uTime * 0.8 + id.x)) * (f - 0.5) * (0.8 - 0.25 * on * pulse) + 0.5;
    vec3 col = hue(vivid(tap(q), 1.6), id.x * 0.75 + id.y * 1.4 + uTime * 0.7);
    float line = step(0.03, min(min(f.x, 1.0-f.x), min(f.y, 1.0-f.y)));
    return mix(col * 0.6, col * 1.15, on) * line;
  }
  if (mode < 3.5) {
    // ondas em faixas
    float band = floor((p.y + 0.5) * 24.0);
    float dir = mod(band, 2.0) * 2.0 - 1.0;
    float w = sin(band * 0.5 + uTime * 2.2) * 0.22 + dir * uTime * 0.12;
    vec3 c = tap(vec2(p.x / ar * 0.8 + w, p.y * 0.9 + 0.5 + 0.06 * sin(p.x * 9.0 + uTime * 3.0)));
    return hue(vivid(c, 1.5), 2.2 * sin(band * 0.22 + uTime * 0.7));
  }
  if (mode < 4.5) {
    // tinta líquida: a obra escorre em correntes que se dobram
    vec2 q = vec2(fbm(p * 2.2 + slow * 3.0), fbm(p * 2.2 + 5.2 - slow * 2.4));
    vec2 r = vec2(fbm(p * 1.8 + q * 2.6 + vec2(1.7, 9.2) + slow * 2.0), fbm(p * 1.8 + q * 2.6 + vec2(8.3, 2.8)));
    vec3 c = vivid(tap((p + (r - 0.5) * 1.7) * fit + 0.5), 1.6);
    float vein = smoothstep(0.42, 0.5, abs(fract(r.x * 7.0 + slow) - 0.5));
    return mix(hue(c, r.y * 7.0 + uTime * 0.5), acid(r.x * 1.6 + slow * 2.0) * 0.9, 0.3 + 0.35 * vein);
  }
  if (mode < 5.5) {
    // espiral infinita: a obra dentro dela mesma (Droste)
    float r = max(length(p), 0.002), a = atan(p.y, p.x) / TAU;
    float l = log(r) * 0.62 - uTime * 0.22;
    vec2 q = vec2(a * 3.0 + l, l * 1.5 - a * 2.0);
    vec3 c = hue(vivid(tap(q), 1.6), (l + a) * TAU);
    float arm = smoothstep(0.03, 0.07, abs(fract(q.x) - 0.5));
    return mix(acid(l + slow) * 1.1, c, arm) * smoothstep(0.0, 0.10, r);
  }
  if (mode < 6.5) {
    // fractal de dobras
    vec2 q = p * 1.5;
    float glow = 0.0, k = 1.0, trap = 9.0;
    for (int i = 0; i < 6; i++) {
      q = abs(q) - vec2(0.42 + 0.10 * sin(slow * 2.0), 0.30 + 0.08 * cos(slow * 2.7));
      q = rot(0.62 + slow * 0.7) * q * 1.32;
      k *= 1.32;
      trap = min(trap, dot(q, q));
      glow += 0.005 / (abs(q.x) / k + 0.005);
    }
    vec3 c = hue(vivid(tap(q * 0.8 * fit), 1.6), sqrt(trap) * 9.0 + length(q) * 1.6 + uTime * 0.5);
    return c * (0.35 + 1.1 * smoothstep(0.0, 0.35, trap)) + acid(length(p) * 0.9 - slow * 3.0) * glow * (0.045 + 0.02 * pulse);
  }
  if (mode < 7.5) {
    // interferência: três fontes de ondas em círculo, coloridas pela obra
    float w = 0.0;
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      vec2 c = vec2(cos(slow * (3.0 + f) + f * 2.1) * 0.75, sin(slow * (4.0 - f) + f * 1.7) * 0.32);
      w += sin(length(p - c) * 46.0 - uTime * 4.0);
    }
    vec3 c = vivid(tap((p * 0.8 + normalize(p + 0.001) * w * 0.03) * fit + 0.5), 1.7);
    float ring = smoothstep(-0.25, 0.25, w);
    return mix(hue(c, 2.6 + uTime * 0.6) * 0.45, hue(c, uTime * 0.6), ring) + acid(w * 0.15 + slow * 3.0) * smoothstep(0.35, 0.0, abs(w)) * 0.45;
  }
  if (mode < 8.5) {
    // prismas: triângulos espelhados com as cores separadas como num cristal
    lod = 2.5;
    vec2 q = rot(slow) * p * 3.2 + slow;
    vec2 sk = vec2(q.x + q.y * 0.57735, q.y * 1.1547);
    vec2 id = floor(sk), f = fract(sk);
    float up = step(1.0, f.x + f.y);
    vec2 u = mix(f, 1.0 - f.yx, up);
    float h = hash(id + up * 17.0);
    float edge = min(min(u.x, u.y), 1.0 - u.x - u.y);
    vec2 b = rot(floor(h * 6.0) * TAU / 6.0 + 0.5 * sin(uTime * 0.6 + h * 9.0)) * (u - 0.33) * 0.7 + 0.5;
    float sp = 0.03 + 0.05 * (1.0 - smoothstep(0.0, 0.3, edge));
    vec3 c = vec3(tap(b + sp).r, tap(b).g, tap(b - sp).b);
    c = hue(vivid(c, 1.7), h * TAU + uTime * 0.7) * (0.65 + 0.5 * h);
    return c + acid(h + slow * 2.0) * smoothstep(0.035, 0.0, edge) * 0.8;
  }
  if (mode < 9.5) {
    // contorno neon: as linhas da obra acesas, com ecos que se afastam
    vec3 col = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float z = fract(float(i) * 0.25 + uTime * 0.12);
      vec2 q = rot((z - 0.5) * 0.7) * p * mix(1.7, 0.45, z) * fit + 0.5;
      float e = 0.006;
      float c0 = lum(tap(q));
      float g = abs(lum(tap(q + vec2(e, 0.0))) - c0) + abs(lum(tap(q + vec2(0.0, e))) - c0);
      col += acid(z + c0 * 0.6 + slow * 2.0) * smoothstep(0.03, 0.22, g) * sin(z * 3.1416);
    }
    return col * 1.1 + hue(tap(p * fit + 0.5), uTime * 0.4) * 0.07;
  }
  if (mode < 10.5) {
    // bolhas de lava: cada bolha é uma lente sobre a obra
    float f = 0.0;
    vec2 g = vec2(0.0);
    for (int i = 0; i < 7; i++) {
      float n = float(i);
      vec2 c = vec2(sin(n * 2.4 + slow * 1.8) * uAspect * 0.42, sin(uTime * (0.22 + 0.05 * n) + n * 1.9) * 0.40);
      vec2 d = p - c;
      float s = 0.036 + 0.014 * sin(n * 3.0);
      float k = s / (dot(d, d) + 0.004);
      f += k;
      g += d * k;
    }
    float in_ = smoothstep(0.95, 1.05, f);
    vec3 lens = hue(vivid(tap((p * 0.5 - g * 0.8 / max(f, 0.2)) * fit + 0.5), 1.7), f * 0.9 + uTime * 0.4) * 1.15;
    vec3 out_ = hue(vivid(tap(p * 0.7 * fit + 0.5 + 0.04 * sin(p.yx * 8.0 + uTime)), 1.4), 3.0 - uTime * 0.3) * 0.32;
    float rim = smoothstep(0.35, 0.0, abs(f - 1.0));
    return mix(out_, lens, in_) + acid(f * 0.3 + slow * 3.0) * rim * 0.55;
  }
  // colmeia: hexágonos em ondas que saem do centro
  vec2 q = p * 6.0, s = vec2(1.0, 1.7320508);
  vec2 a = mod(q, s) - s * 0.5, b = mod(q - s * 0.5, s) - s * 0.5;
  vec2 h = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = q - h;
  float d = max(abs(h.x), dot(abs(h), s * 0.5));
  float wave = 0.5 + 0.5 * sin(length(id) * 1.1 - uTime * 2.4);
  vec2 z = rot(wave * 2.2) * h * (0.35 + 0.5 * wave);
  vec3 c = hue(vivid(tap((id / 6.0 + z * 0.5) * fit + 0.5), 1.7), length(id) * 0.6 - uTime * 0.9);
  return c * (0.35 + 0.85 * wave) * smoothstep(0.5, 0.46, d) + acid(length(id) * 0.12 - slow * 3.0) * smoothstep(0.05, 0.0, abs(d - 0.47)) * (0.25 + 0.6 * wave);
}

/* Fundos muito claros são contidos para o painel não ofuscar. */
vec3 pattern(vec2 p, float mode){
  vec3 c = raw(p, mode);
  // desenho em preto e branco também ganha cor: os cinzas recebem um arco-íris que corre pelo painel
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(acid(length(p) * 0.45 + lum(c) * 0.5 - uTime * 0.12) * lum(c) * 1.5, c, smoothstep(0.10, 0.32, sat));
  return c * mix(1.0, 0.55, smoothstep(0.55, 1.0, lum(c)));
}

/* Obra inteira ("contain"), sobre um eco escuro do efeito e linhas vermelhas de perspectiva. */
vec3 stage(sampler2D t, float ar, float has, vec2 p, vec3 echo, float px){
  vec2 center = uCompact > 0.5 ? vec2(0.0, 0.07) : vec2(0.50, 0.0);
  vec2 box = uCompact > 0.5 ? vec2(1.6, 0.76) : vec2(1.24, 0.88);
  float h = min(box.y, box.x / ar);
  vec2 size = vec2(h * ar, h);
  vec2 q = (p - center) / size + 0.5;
  vec3 bg = echo * 0.10 + vec3(0.006, 0.005, 0.01);
  float lx = abs(fract(p.x * 6.0) - 0.5), ly = abs(fract(p.y * 6.0 + (uReduce > 0.5 ? 0.0 : uTime * 0.25)) - 0.5);
  float grid = max(smoothstep(0.03 + px * 6.0, 0.0, lx), smoothstep(0.03 + px * 6.0, 0.0, ly));
  bg += vec3(0.45, 0.01, 0.015) * grid * 0.28;
  vec2 d = abs(p - center) - size * 0.5;
  float out_ = max(d.x, d.y);
  bg = mix(vec3(0.70, 0.02, 0.02), bg, smoothstep(0.012, 0.012 + px, out_)); // filete vermelho
  float in_ = smoothstep(px, 0.0, out_);
  vec3 art = has > 0.5 ? textureGrad(t, clamp(q, 0.0, 1.0), dFdx(q), dFdy(q)).rgb : vec3(0.02);
  return mix(bg, art, in_);
}

void main(){
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float px = max(fwidth(p.y), 0.0005) * 1.2;

  // sai: o efeito toma o painel em blocos; entra: a obra nova se monta em blocos sobre o efeito da anterior
  vec2 cell = floor(vec2(vUv.x * uAspect, vUv.y) * 12.0);
  float n = hash(cell) * 0.6 + 0.4 * clamp(length(p) / 1.3, 0.0, 1.0);
  bool in_ = uReduce < 0.5 && uEnter < 1.0 && n > uEnter * 1.02;
  bool out_ = uReduce < 0.5 && uWild > 0.0 && n < uWild * 1.02;
  src = in_ ? 0.0 : 1.0;
  vec3 fx = uReduce > 0.5 ? vec3(0.06) : pattern(p, in_ ? uModeA : uModeB); // calculado uma vez só por ponto
  vec3 col = stage(tB, arB, hasB, p, fx, px);

  // letreiro e sequenciador de 16 passos
  vec2 tc = uCompact > 0.5 ? vec2(0.0, -0.415) : vec2(-0.70, 0.06);
  vec2 ts = uCompact > 0.5 ? vec2(1.6, 1.6 / uTextAr) : vec2(0.86, 0.86 / uTextAr);
  vec2 tq = (p - tc) / ts + 0.5;
  if (all(greaterThan(tq, vec2(0.0))) && all(lessThan(tq, vec2(1.0)))) {
    vec4 tx = texture2D(tText, tq);
    float typed = uReduce > 0.5 ? 1.0 : step(tq.x, uEnter * 1.2);
    col = mix(col, tx.rgb, tx.a * typed);
  }
  if (uCompact < 0.5) {
    vec2 s = vec2((p.x + 1.13) / 0.86 * 16.0, (p.y + 0.40) / 0.05375);
    if (s.x > 0.0 && s.x < 16.0 && s.y > 0.0 && s.y < 1.0) {
      vec2 f = abs(fract(s) - 0.5);
      float now = uReduce > 0.5 ? 0.0 : 1.0 - step(0.5, abs(floor(s.x) - mod(floor(uBeat * 4.0), 16.0)));
      col = mix(col, mix(vec3(0.10, 0.004, 0.006), vec3(1.0, 0.05, 0.03), now), step(max(f.x, f.y), 0.36));
    }
  }

  if (uReduce > 0.5) {
    col = mix(stage(tA, arA, hasA, p, fx, px), col, uEnter);
  } else {
    if (in_ || out_) col = fx;
    col *= 0.96 + 0.06 * exp(-3.0 * fract(uBeat));
  }

  // trama de LEDs: só de perto, quando cada ponto ocupa pixels suficientes
  vec2 dots = vUv * vec2(uAspect, 1.0) * 260.0;
  float near = smoothstep(0.42, 0.18, max(fwidth(dots.x), fwidth(dots.y)));
  float led = smoothstep(0.62, 0.30, length(fract(dots) - 0.5));
  col *= mix(1.0, 0.62 + 0.5 * led, near);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

type Loaded = { tex: THREE.Texture; ar: number; color: THREE.Color };

/** Carrega a imagem e tira dela a cor média, que ilumina o piso e as paredes em volta do painel. */
async function loadWork(w: LedWork): Promise<Loaded | null> {
  const get = (src: string) =>
    new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = src;
    });
  const img = await get(ledImage(w.url)).catch(() => get(w.url)).catch(() => null);
  if (!img) return null;
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return { tex, ar: img.width / img.height, color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace) };
}

/** Letreiro: coleção, título e ano, em maiúsculas de largura fixa. */
function drawText(c: HTMLCanvasElement, w: LedWork | null, heading: string, compact: boolean) {
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, c.width, c.height);
  const mono = (px: number, weight = 700) => `${weight} ${px}px "Courier New", ui-monospace, Menlo, monospace`;
  if (!w) {
    ctx.fillStyle = "#f4efe6";
    ctx.font = mono(compact ? 60 : 72);
    ctx.fillText(heading.toUpperCase(), 0, c.height / 2);
    return;
  }
  const title = w.title.toUpperCase();
  const meta = [w.collection, w.year].filter(Boolean).join(" · ").toUpperCase();
  if (compact) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#f4efe6";
    let px = 66;
    for (ctx.font = mono(px); px > 40 && ctx.measureText(title).width > c.width - 20; ctx.font = mono(px)) px -= 4;
    const line = wrap(ctx, title, c.width - 60);
    ctx.fillText(line.length > 1 ? `${line[0]}…` : title, c.width / 2, 66, c.width - 20);
    ctx.fillStyle = "#ff3b30";
    ctx.font = mono(46);
    ctx.fillText(meta, c.width / 2, 124, c.width - 20);
    return;
  }
  ctx.fillStyle = "#ff3b30";
  ctx.font = mono(46);
  let y = 60;
  for (const l of wrap(ctx, meta, c.width).slice(0, 2)) {
    ctx.fillText(l, 0, y, c.width);
    y += 54;
  }
  ctx.fillRect(0, y - 24, 140, 8);
  y += 70;
  ctx.fillStyle = "#f4efe6";
  // Títulos longos diminuem até caber em cinco linhas.
  let px = 96;
  let lines: string[] = [];
  for (; px >= 52; px -= 8) {
    ctx.font = mono(px);
    lines = wrap(ctx, title, c.width);
    if (lines.length <= 5 && lines.every((l) => ctx.measureText(l).width <= c.width)) break;
  }
  for (const l of lines.slice(0, 5)) {
    ctx.fillText(l, 0, y, c.width);
    y += px * 1.08;
  }
}

export function Led({ p, show, ctl, compact, onSelect }: { p: Placed; show: LedShow; ctl: Ctl; compact: boolean; onSelect: (i: number) => void }) {
  const reduce = ctl.reduce;
  const light = useRef<THREE.PointLight>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const text = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = compact ? 144 : 768;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [compact]);
  useEffect(() => () => text.dispose(), [text]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VS,
        fragmentShader: FS,
        toneMapped: false,
        uniforms: {
          tA: { value: null }, tB: { value: null }, tText: { value: null }, arA: { value: 1 }, arB: { value: 1 }, hasA: { value: 0 }, hasB: { value: 0 },
          uTime: { value: 0 }, uBeat: { value: 0 }, uEnter: { value: 1 }, uWild: { value: 0 }, uModeA: { value: 0 }, uModeB: { value: 0 },
          uAspect: { value: p.w / p.h }, uCompact: { value: 0 }, uReduce: { value: 0 }, uTextAr: { value: 1 },
        },
      }),
    [p.w, p.h],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  /** Imagens por posição na sequência: a anterior, a atual e a próxima. */
  const slots = useRef(new Map<number, { img: Loaded | null; done: boolean }>());
  const seen = useRef({ id: -1, index: -2, text: "" });
  const clear = (keep?: (k: number) => boolean) => {
    for (const [k, v] of slots.current)
      if (!keep?.(k)) {
        v.img?.tex.dispose();
        slots.current.delete(k);
      }
  };
  useEffect(() => {
    const m = slots.current;
    return () => {
      m.forEach((v) => v.img?.tex.dispose());
      m.clear();
    };
  }, []);

  useFrame((_, dt) => {
    const u = mat.uniforms;
    // Se a imagem atual ainda não chegou, o relógio espera na entrada em vez de mostrar um quadro vazio.
    const before = phase(show.t);
    const waiting = !!show.list && before.enter < 0.05 && slots.current.get(before.index)?.done === false && !(show.audio && !show.audio.paused);
    if (!waiting) tick(show, dt);
    // A música enche a sala perto do painel e fica ao fundo junto do elevador.
    if (show.audio) show.audio.volume = Math.max(0.25, Math.min(0.9, 1.15 - Math.hypot(ctl.pose.x - p.x, ctl.pose.z - p.z) / 26));
    const ph = phase(show.t);
    if (seen.current.id !== show.id) {
      clear();
      seen.current.id = show.id;
      seen.current.index = -2;
    }
    if (seen.current.index !== ph.index) {
      seen.current.index = ph.index;
      clear((k) => k >= ph.index - 1 && k <= ph.index + 1);
      for (const k of [ph.index, ph.index + 1]) {
        const w = show.list?.at(k);
        if (!w || slots.current.has(k)) continue;
        const slot: { img: Loaded | null; done: boolean } = { img: null, done: false };
        slots.current.set(k, slot);
        loadWork(w).then((img) => {
          slot.done = true;
          if (slots.current.get(k) === slot) slot.img = img;
          else img?.tex.dispose();
        });
      }
    }
    const work = show.list?.at(ph.index) ?? null;
    const key = `${compact}|${show.id}|${ph.index}|${show.heading}`;
    if (seen.current.text !== key) {
      seen.current.text = key;
      drawText(text.image as HTMLCanvasElement, work, show.heading, compact);
      text.needsUpdate = true;
    }
    const a = slots.current.get(ph.index - 1)?.img ?? null;
    const b = slots.current.get(ph.index)?.img ?? null;
    u.tA.value = a?.tex ?? null;
    u.tB.value = b?.tex ?? null;
    u.arA.value = a?.ar ?? 1;
    u.arB.value = b?.ar ?? 1;
    u.hasA.value = a ? 1 : 0;
    u.hasB.value = b ? 1 : 0;
    u.tText.value = text;
    u.uTextAr.value = 1024 / (compact ? 144 : 768);
    u.uTime.value = show.t;
    u.uBeat.value = ph.beat;
    u.uEnter.value = ph.enter;
    u.uWild.value = reduce ? 0 : ph.wild;
    u.uModeA.value = effectAt(ph.index - 1, show.effect);
    u.uModeB.value = effectAt(ph.index, show.effect);
    u.uCompact.value = compact ? 1 : 0;
    u.uReduce.value = reduce ? 1 : 0;
    const c = b?.color ?? a?.color;
    if (c) {
      const k = reduce ? 1 : Math.min(1, dt * 2);
      light.current?.color.lerp(c, k);
      glow.current?.color.lerp(c, k);
    }
  });

  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
      <mesh position={[0, 0, -0.03]}>
        <boxGeometry args={[p.w + 0.2, p.h + 0.2, 0.12]} />
        <meshStandardMaterial color="#08080b" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh
        position={[0, 0, 0.035]}
        material={mat}
        onClick={(e) => (e.stopPropagation(), onSelect(p.idx))}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        <planeGeometry args={[p.w, p.h]} />
      </mesh>
      {/* luz do painel na sala e reflexo no piso */}
      <pointLight ref={light} position={[0, 0.2, 2]} intensity={14} distance={11} decay={1.6} color="#803020" />
      <mesh position={[0, -p.y + 0.012, 2.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[p.w * 1.25, 6.4]} />
        <meshBasicMaterial ref={glow} map={lightPoolTexture()} transparent blending={THREE.AdditiveBlending} depthWrite={false} opacity={0.4} color="#803020" />
      </mesh>
    </group>
  );
}
