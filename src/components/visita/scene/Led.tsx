"use client";
/* eslint-disable react-hooks/immutability -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { LedWork } from "@/modules/visita/types";
import { MODES, ledImage, phase, tick, type LedShow } from "../led-show";
import type { Placed } from "./layout";
import type { Ctl } from "./World";
import { lightPoolTexture, wrap } from "./textures";

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

/**
 * Motion graphic do painel. A obra aparece inteira e com as cores originais na maior parte do tempo;
 * os padrões (caleidoscópio, túnel, mosaico e ondas) são feitos com a própria imagem dela.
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
vec3 tap(sampler2D t, float has, vec2 p){ return has > 0.5 ? textureLod(t, mirror(p), 1.0).rgb : vec3(0.05, 0.0, 0.01); }

vec3 raw(sampler2D t, float ar, float has, vec2 p, float mode){
  float pulse = 1.0 - fract(uBeat);
  float slow = uTime * 0.11;
  if (mode < 0.5) {
    // caleidoscópio
    float r = length(p), a = atan(p.y, p.x) + slow;
    float s = TAU / 8.0;
    a = abs(mod(a, s) - s * 0.5);
    vec2 q = r * vec2(cos(a), sin(a)) * (0.95 + 0.25 * sin(slow * 1.7)) + vec2(slow * 0.6, 0.1);
    return hue(tap(t, has, q * vec2(1.0/ar, 1.0) * 1.3), sin(slow * 2.0 + r * 2.0) * 0.8);
  }
  if (mode < 1.5) {
    // túnel que avança no compasso
    float r = max(length(p * vec2(0.8, 1.0)), 0.04), a = atan(p.y, p.x) / TAU;
    vec3 c = tap(t, has, vec2(a * 6.0, 0.32 / r + uTime * 0.35 + pulse * 0.02));
    return hue(c, 0.32 / r * 0.5) * smoothstep(0.02, 0.32, r) * 1.15;
  }
  if (mode < 2.5) {
    // mosaico: a obra repetida, com uma casa acesa por vez, como um sequenciador
    vec2 g = vec2(6.0, 3.0), c = vec2(p.x / uAspect + 0.5, p.y + 0.5) * g;
    vec2 id = floor(c), f = fract(c);
    float step16 = floor(uBeat * 2.0);
    float on = step(0.80, hash(id + mod(step16, 32.0) * 0.37));
    vec2 q = mix(f, vec2(1.0 - f.x, f.y), mod(id.x + id.y, 2.0));
    vec3 col = hue(tap(t, has, (q - 0.5) * 0.8 + 0.5), (id.x * 0.55 + id.y * 1.1) + slow * 3.0);
    float line = step(0.03, min(min(f.x, 1.0-f.x), min(f.y, 1.0-f.y)));
    return mix(col * 0.55, col * 1.1, on) * line;
  }
  // ondas em faixas
  float band = floor((p.y + 0.5) * 18.0);
  float dir = mod(band, 2.0) * 2.0 - 1.0;
  float w = sin(band * 0.7 + uTime * 2.2) * 0.16 + dir * uTime * 0.10;
  return hue(tap(t, has, vec2(p.x / ar * 0.8 + w, p.y * 0.9 + 0.5 + 0.03 * sin(p.x * 9.0 + uTime * 3.0))), 0.6 * sin(band * 0.35 + uTime));
}

/* Fundos muito claros são contidos para o painel não ofuscar. */
vec3 pattern(sampler2D t, float ar, float has, vec2 p, float mode){
  vec3 c = raw(t, ar, has, p, mode);
  return c * mix(1.0, 0.55, smoothstep(0.55, 1.0, dot(c, vec3(0.2126, 0.7152, 0.0722))));
}

/* Obra inteira ("contain"), sobre um eco escuro dela mesma e linhas vermelhas de perspectiva. */
vec3 stage(sampler2D t, float ar, float has, vec2 p, float mode, float px){
  vec2 center = uCompact > 0.5 ? vec2(0.0, 0.07) : vec2(0.50, 0.0);
  vec2 box = uCompact > 0.5 ? vec2(1.6, 0.76) : vec2(1.24, 0.88);
  float h = min(box.y, box.x / ar);
  vec2 size = vec2(h * ar, h);
  vec2 q = (p - center) / size + 0.5;
  vec3 bg = uReduce > 0.5 ? vec3(0.012, 0.012, 0.018) : pattern(t, ar, has, p, mode) * 0.035 + vec3(0.006, 0.005, 0.01);
  float lx = abs(fract(p.x * 6.0) - 0.5), ly = abs(fract(p.y * 6.0 + (uReduce > 0.5 ? 0.0 : uTime * 0.25)) - 0.5);
  float grid = max(smoothstep(0.03 + px * 6.0, 0.0, lx), smoothstep(0.03 + px * 6.0, 0.0, ly));
  bg += vec3(0.45, 0.01, 0.015) * grid * 0.28;
  vec2 d = abs(p - center) - size * 0.5;
  float out_ = max(d.x, d.y);
  bg = mix(vec3(0.70, 0.02, 0.02), bg, smoothstep(0.012, 0.012 + px, out_)); // filete vermelho
  float in_ = smoothstep(px, 0.0, out_);
  vec3 art = has > 0.5 ? texture2D(t, clamp(q, 0.0, 1.0)).rgb : vec3(0.02);
  return mix(bg, art, in_);
}

void main(){
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float px = max(fwidth(p.y), 0.0005) * 1.2;
  vec3 col = stage(tB, arB, hasB, p, uModeB, px);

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
    col = mix(stage(tA, arA, hasA, p, uModeA, px), col, uEnter);
  } else {
    // sai: padrões tomam o painel em blocos; entra: a obra nova se monta em blocos
    vec2 cell = floor(vec2(vUv.x * uAspect, vUv.y) * 12.0);
    float n = hash(cell) * 0.6 + 0.4 * clamp(length(p) / 1.3, 0.0, 1.0);
    if (uWild > 0.0 && n < uWild * 1.02) col = pattern(tB, arB, hasB, p, uModeB);
    if (uEnter < 1.0 && n > uEnter * 1.02) col = pattern(tA, arA, hasA, p, uModeA);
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
    u.uModeA.value = (ph.index - 1 + MODES) % MODES;
    u.uModeB.value = ph.index % MODES;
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
