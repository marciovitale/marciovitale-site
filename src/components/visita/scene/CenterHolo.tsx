"use client";
/* eslint-disable react-hooks/immutability -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { HoloWork } from "@/modules/visita/types";
import { ledImage } from "../led-show";
import type { Placed } from "./layout";
import { loadTexture, wrap } from "./textures";
import { HOLO_FS, HOLO_VS } from "./holo-shader";

const ART_H = 0.76;
const ART_W = 1.5;
const TEXT_W = 1.5;
const TEXT_H = 0.5;

/** Descrição da obra em luz azul, logo abaixo do holograma. */
function describe(w: HoloWork): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = Math.round((1280 * TEXT_H) / TEXT_W);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(6,18,30,0.86)";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "rgba(110,215,255,0.85)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
  const pad = 48;
  ctx.fillStyle = "#ffffff";
  ctx.font = '600 72px Georgia, "Times New Roman", serif';
  let y = 98;
  const title = wrap(ctx, w.title, c.width - pad * 2);
  ctx.fillText(title.length > 1 ? `${title[0]}…` : (title[0] ?? ""), pad, y);
  ctx.fillStyle = "#c9ecff";
  ctx.font = '400 50px system-ui, -apple-system, "Segoe UI", sans-serif';
  y += 74;
  const lines = wrap(ctx, w.text || w.caption || "Toque para ver a obra.", c.width - pad * 2);
  const max = Math.floor((c.height - y - 24) / 62) + 1;
  lines.slice(0, max).forEach((l, i) => {
    ctx.fillText(i === max - 1 && lines.length > max ? `${l.replace(/[\s.,;:]+$/, "")}…` : l, pad, y, c.width - pad * 2);
    y += 62;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Holograma central: uma obra da sala por vez, projetada de uma base no piso, com a descrição embaixo. */
export function CenterHolo({ p, work, reduce, onSelect }: { p: Placed; work: HoloWork; reduce: boolean; onSelect: (i: number) => void }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const art = useRef<THREE.Mesh>(null);
  const t0 = useRef(-1);
  useEffect(() => {
    let alive = true;
    const url = work.img.url;
    loadTexture(ledImage(url))
      .then((t) => t ?? loadTexture(url))
      .then((t) => {
        if (!alive) return;
        t0.current = -1;
        setTex(t);
      });
    return () => {
      alive = false;
    };
  }, [work]);
  const text = useMemo(() => describe(work), [work]);
  useEffect(() => () => text.dispose(), [text]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: HOLO_VS,
        fragmentShader: HOLO_FS,
        uniforms: { map: { value: null }, hasMap: { value: 0 }, uTime: { value: 0 }, uReveal: { value: 0 }, uTrue: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const img = tex?.image as { width: number; height: number } | undefined;
  const ar = img ? img.width / img.height : 1;
  const h = Math.min(ART_H, ART_W / ar);
  const w = h * ar;
  const base = 0.7; // borda de baixo da obra
  useFrame((s) => {
    const now = s.clock.elapsedTime;
    if (t0.current < 0) t0.current = now;
    const t = now - t0.current;
    const u = mat.uniforms;
    u.map.value = tex;
    u.hasMap.value = tex ? 1 : 0;
    u.uTime.value = reduce ? 0 : now;
    u.uReveal.value = reduce ? 1 : Math.min(1, t / 1.1);
    // Começa azul, como projeção, e chega às cores verdadeiras da obra.
    u.uTrue.value = reduce ? 1 : Math.min(1, Math.max(0, (t - 1.3) / 1.1));
    if (art.current) art.current.position.y = base + h / 2 + (reduce ? 0 : Math.sin(now * 1.3) * 0.012);
  });
  const beam = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const [a, b, y0] = [w / 2, h, 0.2];
    const top = base + b;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, y0, 0, -a, base, 0, -a, top, 0, 0, y0, 0, a, base, 0, a, top, 0, 0, y0, 0, -a, base, 0, a, base, 0]), 3));
    return g;
  }, [w, h]);
  useEffect(() => () => beam.dispose(), [beam]);
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(p.idx);
  };
  const over = (on: boolean) => () => {
    document.body.style.cursor = on ? "pointer" : "";
  };
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.14, 48]} />
        <meshStandardMaterial color="#101820" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.146, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.24, 0.36, 48]} />
        <meshBasicMaterial color="#6fdcff" toneMapped={false} />
      </mesh>
      <mesh geometry={beam}>
        <meshBasicMaterial color="#5fd0ff" transparent opacity={0.08} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={art} position={[0, base + h / 2, 0]} material={mat} renderOrder={2} onClick={click} onPointerOver={over(true)} onPointerOut={over(false)}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh position={[0, 0.41, 0.12]} rotation={[-0.2, 0, 0]} renderOrder={3} onClick={click} onPointerOver={over(true)} onPointerOut={over(false)}>
        <planeGeometry args={[TEXT_W, TEXT_H]} />
        <meshBasicMaterial map={text} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}
