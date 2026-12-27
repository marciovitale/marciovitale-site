"use client";
/* eslint-disable react-hooks/immutability -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { HoloWork } from "@/modules/visita/types";
import type { LedShow } from "../led-show";
import { CenterHolo } from "./CenterHolo";
import { HOLO_FS, HOLO_VS } from "./holo-shader";
import { Led } from "./Led";
import { NeonFloor } from "./NeonFloor";
import { CAR_Z, ELEV_WALL, EYE, ROOM, ambienceFor, furnitureSpots, walkBounds, type Ambience, type Placed, type Plan, type ViewNode } from "./layout";
import { arrowTexture, lightPoolTexture, loadTexture, textTexture } from "./textures";

/* ------------------------------------------------------------------ controle */
export type Pose = { x: number; z: number; yaw: number; pitch: number; doors: number; fade: number; y: number };
type Anim = { t0: number; dur: number; from: Pose; to: Partial<Pose>; done?: () => void; /** contorno dos obstáculos, em vez da linha reta */ path?: [number, number][] };

export type Ctl = {
  pose: Pose;
  queue: Anim[];
  reduce: boolean;
  dragDist: number;
  holoT0: number;
  holoTrue: boolean;
  /** holograma ampliado: vem para a frente da câmera e ocupa a tela */
  holoBig: boolean;
};

export function makeCtl(reduce: boolean): Ctl {
  return { pose: { x: 0, z: 0, yaw: 0, pitch: 0, doors: 0, fade: 0, y: EYE }, queue: [], reduce, dragDist: 0, holoT0: 0, holoTrue: true, holoBig: false };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Enfileira um movimento; com movimento reduzido, vira corte seco. */
export function animate(ctl: Ctl, to: Partial<Pose>, dur: number, done?: () => void, path?: [number, number][]) {
  ctl.queue.push({ t0: -1, dur: ctl.reduce ? 0.001 : dur, from: { ...ctl.pose }, to, done, path });
}
export const pathLength = (path: [number, number][]) => path.slice(1).reduce((m, q, i) => m + Math.hypot(q[0] - path[i][0], q[1] - path[i][1]), 0);
function along(path: [number, number][], e: number): [number, number] {
  let left = pathLength(path) * e;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d && d > 0) return [a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d];
    left -= d;
  }
  return path[path.length - 1];
}
export const busy = (ctl: Ctl) => ctl.queue.length > 0;

function Rig({ ctl, fadeRef }: { ctl: Ctl; fadeRef: React.RefObject<HTMLDivElement | null> }) {
  const { camera } = useThree();
  useFrame((state) => {
    const a = ctl.queue[0];
    if (a) {
      const now = state.clock.elapsedTime;
      if (a.t0 < 0) {
        a.t0 = now;
        a.from = { ...ctl.pose };
      }
      const t = Math.min(1, (now - a.t0) / a.dur);
      const e = ease(t);
      const p = ctl.pose;
      for (const k of ["x", "z", "y", "pitch", "doors", "fade"] as const) {
        const v = a.to[k];
        if (v !== undefined) p[k] = a.from[k] + (v - a.from[k]) * e;
      }
      if (a.path) [p.x, p.z] = along(a.path, e);
      if (a.to.yaw !== undefined) p.yaw = a.from.yaw + angDiff(a.from.yaw, a.to.yaw) * e;
      if (t >= 1) {
        ctl.queue.shift();
        a.done?.();
      }
    }
    const p = ctl.pose;
    camera.position.set(p.x, p.y, p.z);
    camera.rotation.set(p.pitch, p.yaw, 0, "YXZ");
    if (fadeRef.current) fadeRef.current.style.opacity = String(p.fade);
  });
  return null;
}

/* --------------------------------------------------------------- utilidades */
function useTex(url: string | null | undefined) {
  const [t, setT] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let alive = true;
    if (url) loadTexture(url).then((x) => alive && setT(x));
    return () => {
      alive = false;
    };
  }, [url]);
  return t;
}

function useTextTex(opts: Parameters<typeof textTexture>[0]) {
  const key = JSON.stringify(opts);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave serializada cobre as opções
  const t = useMemo(() => textTexture(opts), [key]);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

const hover = (on: boolean) => () => {
  document.body.style.cursor = on ? "pointer" : "";
};

/* --------------------------------------------------------------------- sala */
function Room({ amb, plan, floorLabel }: { amb: Ambience; plan: Plan; floorLabel: string }) {
  const { end, hw: HW, h: H, room } = plan;
  const len = ELEV_WALL - end;
  const mid = (ELEV_WALL + end) / 2;
  const strips = useMemo(() => {
    const out: number[] = [];
    for (let z = 0; z > end + 1; z -= 3.2) out.push(z - 1);
    return out;
  }, [end]);
  const sign = useTextTex({ title: floorLabel, bg: "#11111a", fg: "#f3c969", w: 2, h: 0.36, align: "center", size: 1.6 });
  return (
    <group>
      {/* piso */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, mid]}>
        <planeGeometry args={[HW * 2, len]} />
        {/* na sala das obras o piso é escuro, para o neon aparecer */}
        <meshStandardMaterial color={room ? "#1b1922" : amb.floor} roughness={room ? 0.4 : amb.floorRough} metalness={0.05} />
      </mesh>
      {/* passadeira central */}
      <mesh visible={!room} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, mid - 0.5]}>
        <planeGeometry args={[1.6, len - 3]} />
        <meshStandardMaterial color={amb.dark ? "#4a3a30" : "#bfb6a6"} roughness={0.9} />
      </mesh>
      {/* paredes */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * HW, H / 2, mid]} rotation={[0, -s * (Math.PI / 2), 0]}>
            <planeGeometry args={[len, H]} />
            <meshStandardMaterial color={amb.wall} roughness={0.92} />
          </mesh>
          <mesh position={[s * (HW - 0.02), 0.06, mid]}>
            <boxGeometry args={[0.04, 0.12, len]} />
            <meshStandardMaterial color={amb.trim} />
          </mesh>
        </group>
      ))}
      {/* teto (terraço é aberto) */}
      {!amb.sky && (
        <>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, mid]}>
            <planeGeometry args={[HW * 2, len]} />
            <meshStandardMaterial color={amb.ceiling} roughness={1} />
          </mesh>
          {strips.flatMap((z) => (room ? [-2.7, 2.7] : [0]).map((x) => (
            <mesh key={`${x}:${z}`} position={[x, H - 0.01, z]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.5, 2.2]} />
              <meshBasicMaterial color={amb.light} />
            </mesh>
          )))}
          {/* trilhos das luminárias */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * (HW - 1.1), H - 0.05, mid]}>
              <boxGeometry args={[0.05, 0.05, len]} />
              <meshStandardMaterial color="#222" />
            </mesh>
          ))}
        </>
      )}
      {/* parede do fundo */}
      <mesh position={[0, H / 2, end]}>
        <planeGeometry args={[HW * 2, H]} />
        <meshStandardMaterial color={amb.dark || room ? "#22212a" : amb.wall} roughness={0.95} />
      </mesh>
      {/* paredes soltas, com quadro nas duas faces */}
      {plan.walls.map((b) => (
        <group key={b.z} position={[b.x, 0, b.z]}>
          <mesh position={[0, ROOM.wallH / 2, 0]}>
            <boxGeometry args={[b.w, ROOM.wallH, b.t]} />
            <meshStandardMaterial color={amb.wall} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[b.w + 0.04, 0.12, b.t + 0.04]} />
            <meshStandardMaterial color={amb.trim} />
          </mesh>
        </group>
      ))}
      {/* parede do elevador */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (HW + 0.9) / 2, H / 2, ELEV_WALL]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[HW - 0.9, H]} />
          <meshStandardMaterial color={amb.wall} roughness={0.92} />
        </mesh>
      ))}
      <mesh position={[0, (H + 2.5) / 2, ELEV_WALL]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.8, H - 2.5]} />
        <meshStandardMaterial color={amb.wall} roughness={0.92} />
      </mesh>
      <mesh position={[0, 2.85, ELEV_WALL - 0.02]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2, 0.36]} />
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Elevator({ ctl, dark }: { ctl: Ctl; dark?: boolean }) {
  const l = useRef<THREE.Mesh>(null);
  const r = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const o = ctl.pose.doors * 0.86;
    if (l.current) l.current.position.x = -0.45 - o;
    if (r.current) r.current.position.x = 0.45 + o;
  });
  const steel = <meshStandardMaterial color="#b9bcc2" metalness={0.85} roughness={0.28} />;
  return (
    <group>
      {/* moldura */}
      {[
        [-0.95, 1.25, 0.1, 2.6],
        [0.95, 1.25, 0.1, 2.6],
        [0, 2.52, 2.0, 0.08],
      ].map(([x, y, w, h], k) => (
        <mesh key={k} position={[x, y, ELEV_WALL - 0.03]}>
          <boxGeometry args={[w, h, 0.06]} />
          <meshStandardMaterial color={dark ? "#c9a46a" : "#2d2c47"} metalness={0.4} roughness={0.4} />
        </mesh>
      ))}
      <mesh ref={l} position={[-0.45, 1.25, ELEV_WALL - 0.06]}>
        <boxGeometry args={[0.9, 2.5, 0.04]} />
        {steel}
      </mesh>
      <mesh ref={r} position={[0.45, 1.25, ELEV_WALL - 0.06]}>
        <boxGeometry args={[0.9, 2.5, 0.04]} />
        {steel}
      </mesh>
      {/* cabine */}
      <mesh position={[0, 0.01, (ELEV_WALL + CAR_Z + 1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, CAR_Z + 1 - ELEV_WALL]} />
        <meshStandardMaterial color="#3b3b42" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.6, (ELEV_WALL + CAR_Z + 1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2, CAR_Z + 1 - ELEV_WALL]} />
        <meshBasicMaterial color="#fff6e6" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s, 1.3, (ELEV_WALL + CAR_Z + 1) / 2]} rotation={[0, -s * (Math.PI / 2), 0]}>
          <planeGeometry args={[CAR_Z + 1 - ELEV_WALL, 2.6]} />
          <meshStandardMaterial color="#c9ccd2" metalness={0.7} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 1.3, CAR_Z + 1]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2, 2.6]} />
        <meshStandardMaterial color="#9fa3ab" metalness={0.6} roughness={0.2} />
      </mesh>
      <pointLight position={[0, 2.4, CAR_Z]} intensity={4} distance={4} color="#fff3e0" />
    </group>
  );
}

/* ------------------------------------------------------------------ peças */
type PieceProps = { p: Placed; amb: Ambience; selected: boolean; onSelect: (i: number) => void };

function Frame({ p, amb, selected, onSelect }: PieceProps) {
  const it = p.it;
  const img = it.kind === "art" ? it.img?.url : it.kind === "album" ? it.cover : null;
  const tex = useTex(img);
  const title = "title" in it ? it.title : "";
  const caption = it.kind === "art" ? it.caption : it.kind === "album" ? (it.albumId ? "ouvir · letras · compartilhar" : "prévia") : "";
  const label = useTextTex({ title, sub: caption || undefined, bg: "#ffffff", fg: "#1b1b1b", w: 0.9, h: 0.34, size: 0.9 });
  const border = it.kind === "album" ? 0.03 : 0.09;
  const mat = it.kind === "album" ? 0 : 0.12;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(p.idx);
  };
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
      {/* luminária: braço no trilho + mancha de luz */}
      <mesh position={[0, p.h / 2 + 0.75, 0.45]} rotation={[0.9, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.09, 0.22, 16]} />
        <meshStandardMaterial color="#1b1b1b" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, p.h * 0.18, 0.012]}>
        <planeGeometry args={[Math.min(p.w * 1.6, p.w + 1.2), Math.min(p.h * 1.8, p.h + 1.4)]} />
        <meshBasicMaterial map={lightPoolTexture()} transparent blending={THREE.AdditiveBlending} depthWrite={false} opacity={amb.dark ? 0.45 : 0.22} color={amb.light} />
      </mesh>
      {/* moldura e passe-partout */}
      <mesh position={[0, 0, 0.04]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <boxGeometry args={[p.w + border * 2, p.h + border * 2, 0.06]} />
        <meshStandardMaterial color={selected ? "#f3c969" : "#141414"} roughness={0.5} />
      </mesh>
      {mat > 0 && (
        <mesh position={[0, 0, 0.072]}>
          <planeGeometry args={[p.w, p.h]} />
          <meshStandardMaterial color="#fbfaf6" roughness={0.95} />
        </mesh>
      )}
      <mesh position={[0, 0, 0.075]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <planeGeometry args={[p.w - mat * 2, p.h - mat * 2]} />
        {tex ? <meshStandardMaterial key="t" map={tex} roughness={0.85} /> : <meshStandardMaterial key="c" color={it.kind === "album" ? "#33333d" : "#e9e5dc"} roughness={0.9} />}
      </mesh>
      {/* etiqueta */}
      <mesh position={p.free ? [0, -p.h / 2 - 0.36, 0.02] : [p.w / 2 + 0.55, -p.h / 2 + 0.2, 0.02]}>
        <planeGeometry args={[0.9, 0.34]} />
        <meshBasicMaterial map={label} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Card({ p, onSelect }: PieceProps) {
  const it = p.it;
  const dark = it.kind === "plaque" || (it.kind === "link" && it.dark) || it.kind === "spotify";
  const title = it.kind === "spotify" ? "Ouça no Spotify" : "title" in it ? it.title : "";
  const sub = it.kind === "spotify" ? "toque para abrir o player oficial" : it.kind === "link" || it.kind === "plaque" ? it.sub : "";
  const tex = useTextTex({ title, sub, bg: it.kind === "spotify" ? "#121212" : dark ? "#2d2c47" : "#ffffff", fg: it.kind === "spotify" ? "#1ed760" : dark ? "#ffffff" : "#161616", w: p.w, h: p.h });
  const clickable = it.kind !== "plaque";
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
      <mesh
        position={[0, 0, 0.03]}
        onClick={clickable ? (e) => (e.stopPropagation(), onSelect(p.idx)) : undefined}
        onPointerOver={clickable ? hover(true) : undefined}
        onPointerOut={clickable ? hover(false) : undefined}
      >
        <boxGeometry args={[p.w, p.h, 0.04]} />
        <meshStandardMaterial attach="material-0" color="#222" />
        <meshStandardMaterial attach="material-1" color="#222" />
        <meshStandardMaterial attach="material-2" color="#222" />
        <meshStandardMaterial attach="material-3" color="#222" />
        <meshBasicMaterial attach="material-4" map={tex} toneMapped={false} />
        <meshStandardMaterial attach="material-5" color="#222" />
      </mesh>
    </group>
  );
}

/** Portal de coleção: capa emoldurada com faixa de título; tocar leva à sala da coleção. */
function Portal({ p, amb, selected, onSelect }: PieceProps) {
  const it = p.it;
  const url = it.kind === "link" ? (it.img ?? null) : null;
  const tex = useTex(url);
  const title = it.kind === "link" ? it.title : "";
  const sub = it.kind === "link" ? it.sub : "";
  const band = useTextTex({ title, sub, bg: "#2d2c47", fg: "#ffffff", w: p.w, h: 0.55, align: "center", size: 1.25 });
  const coverH = p.h - 0.62;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(p.idx);
  };
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
      <mesh position={[0, p.h * 0.1, 0.012]}>
        <planeGeometry args={[p.w + 1.4, p.h + 1.2]} />
        <meshBasicMaterial map={lightPoolTexture()} transparent blending={THREE.AdditiveBlending} depthWrite={false} opacity={amb.dark ? 0.45 : 0.26} color={amb.light} />
      </mesh>
      {/* moldura em arco de portal */}
      <mesh position={[0, 0, 0.05]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <boxGeometry args={[p.w + 0.16, p.h + 0.16, 0.08]} />
        <meshStandardMaterial color={selected ? "#f3c969" : amb.trim} roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh position={[0, p.h / 2 - coverH / 2, 0.095]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <planeGeometry args={[p.w, coverH]} />
        {tex ? <meshStandardMaterial key="t" map={tex} roughness={0.85} /> : <meshStandardMaterial key="c" color="#d8d3c8" roughness={0.9} />}
      </mesh>
      <mesh position={[0, -p.h / 2 + 0.29, 0.096]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <planeGeometry args={[p.w, 0.55]} />
        <meshBasicMaterial map={band} toneMapped={false} />
      </mesh>
      {/* tapete de entrada, convida a se aproximar */}
      <mesh position={[0, -p.y + 0.012, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[p.w, 1.2]} />
        <meshStandardMaterial color={amb.trim} roughness={0.9} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function Tv({ p, selected, onSelect, video }: PieceProps & { video: HTMLVideoElement | null }) {
  const tex = useMemo(() => {
    if (!video) return null;
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [video]);
  return (
    <group position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[p.w + 0.12, p.h + 0.12, 0.08]} />
        <meshStandardMaterial color={selected ? "#f3c969" : "#0d0d10"} metalness={0.3} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.095]} onClick={(e) => (e.stopPropagation(), onSelect(p.idx))} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <planeGeometry args={[p.w, p.h]} />
        {tex ? <meshBasicMaterial key="v" map={tex} toneMapped={false} /> : <meshBasicMaterial key="b" color="#000" />}
      </mesh>
      <mesh position={[0, -p.h / 2 - 0.5, 0.25]}>
        <boxGeometry args={[p.w * 0.9, 0.08, 0.5]} />
        <meshStandardMaterial color="#2a2a2e" />
      </mesh>
    </group>
  );
}


/** Totem de acrílico: obra só de apreciação, em pé no salão, com base preta, filete dourado e luz no topo. */
function Totem({ p, amb, selected, onSelect }: PieceProps) {
  const it = p.it;
  const tex = useTex(it.kind === "art" ? it.img?.url : null);
  const title = "title" in it ? it.title : "";
  const label = useTextTex({ title, sub: "para apreciação · não está à venda", bg: "#141414", fg: "#f3e6c8", w: 0.9, h: 0.3, size: 0.85 });
  const slabH = p.h + 0.4;
  const top = p.y + slabH / 2;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(p.idx);
  };
  return (
    <group position={[p.x, 0, p.z]} rotation={[0, p.rotY, 0]}>
      {/* luz no piso */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.4, 2.4]} />
        <meshBasicMaterial map={lightPoolTexture()} transparent blending={THREE.AdditiveBlending} depthWrite={false} opacity={amb.dark ? 0.5 : 0.3} color={amb.light} />
      </mesh>
      {/* base preta com filete dourado */}
      <mesh position={[0, 0.225, 0]}>
        <boxGeometry args={[p.w + 0.5, 0.45, 0.62]} />
        <meshStandardMaterial color="#141414" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.465, 0]}>
        <boxGeometry args={[p.w + 0.54, 0.03, 0.66]} />
        <meshStandardMaterial color={selected ? "#f3c969" : "#c9a46a"} roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[0, 0.26, 0.312]}>
        <planeGeometry args={[0.9, 0.3]} />
        <meshBasicMaterial map={label} toneMapped={false} />
      </mesh>
      {/* bloco de acrílico */}
      <mesh position={[0, p.y, 0]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
        <boxGeometry args={[p.w + 0.3, slabH, 0.1]} />
        <meshStandardMaterial color="#eaf4ff" roughness={0.04} metalness={0.1} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      {[1, -1].map((f) => (
        <mesh key={f} position={[0, p.y, 0.053 * f]} rotation={[0, f > 0 ? 0 : Math.PI, 0]} onClick={click} onPointerOver={hover(true)} onPointerOut={hover(false)}>
          <planeGeometry args={[p.w, p.h]} />
          {tex ? <meshStandardMaterial key="t" map={tex} roughness={0.35} /> : <meshStandardMaterial key="c" color="#e9e5dc" roughness={0.9} />}
        </mesh>
      ))}
      {/* filete de luz no topo */}
      <mesh position={[0, top + 0.02, 0]}>
        <boxGeometry args={[p.w + 0.34, 0.04, 0.12]} />
        <meshStandardMaterial color="#fff7e6" emissive={amb.light} emissiveIntensity={selected ? 3 : 1.8} />
      </mesh>
    </group>
  );
}

/** Pseudoaleatório determinístico: a mesma escultura sempre que o pavimento é visitado. */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

type SculptPart = { kind: "torus" | "box" | "ico" | "rod" | "cone" | "ring"; pos: [number, number, number]; rot: [number, number, number]; s: number; color: string; metal: number };

/** Uma escultura abstrata por pavimento, gerada a partir do nome do andar (formas, cores e giro lento). */
function Sculpture({ seed, amb, reduce }: { seed: string; amb: Ambience; reduce: boolean }) {
  const parts = useMemo(() => {
    const r = rng(seed);
    const palette = [amb.trim, "#c9a46a", "#d9dade", amb.dark ? "#e8d9c0" : "#2b2b2b", "#b5523b"];
    const kinds: SculptPart["kind"][] = ["torus", "box", "ico", "rod", "cone", "ring"];
    const n = 4 + Math.floor(r() * 3);
    const out: SculptPart[] = [];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const rad = 0.05 + r() * 0.28;
      out.push({
        kind: kinds[Math.floor(r() * kinds.length)],
        pos: [Math.cos(a) * rad, 0.15 + (i / n) * 1.1 + r() * 0.15, Math.sin(a) * rad],
        rot: [r() * Math.PI, r() * Math.PI, r() * Math.PI],
        s: 0.14 + r() * 0.2,
        color: palette[Math.floor(r() * palette.length)],
        metal: r() > 0.4 ? 0.85 : 0.15,
      });
    }
    return out;
  }, [seed, amb]);
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current && !reduce) g.current.rotation.y += dt * 0.18;
  });
  return (
    <group>
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshBasicMaterial map={lightPoolTexture()} transparent blending={THREE.AdditiveBlending} depthWrite={false} opacity={amb.dark ? 0.45 : 0.25} color={amb.light} />
      </mesh>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.75, 0.9, 0.75]} />
        <meshStandardMaterial color={amb.dark ? "#1c1b21" : "#f4f3ef"} roughness={0.6} />
      </mesh>
      <group ref={g} position={[0, 0.9, 0]}>
        {/* haste central que sustenta as formas */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 1.3, 8]} />
          <meshStandardMaterial color="#1b1b1b" metalness={0.8} roughness={0.3} />
        </mesh>
        {parts.map((q, i) => (
          <mesh key={i} position={q.pos} rotation={q.rot}>
            {q.kind === "torus" && <torusGeometry args={[q.s, q.s * 0.28, 16, 48]} />}
            {q.kind === "ring" && <torusGeometry args={[q.s * 1.3, 0.02, 8, 64]} />}
            {q.kind === "box" && <boxGeometry args={[q.s * 1.4, q.s * 0.4, q.s * 0.9]} />}
            {q.kind === "ico" && <icosahedronGeometry args={[q.s * 0.8, 0]} />}
            {q.kind === "rod" && <cylinderGeometry args={[0.025, 0.025, q.s * 4, 10]} />}
            {q.kind === "cone" && <coneGeometry args={[q.s * 0.6, q.s * 1.6, 4]} />}
            <meshStandardMaterial color={q.color} metalness={q.metal} roughness={q.metal > 0.5 ? 0.25 : 0.7} flatShading={q.kind === "ico" || q.kind === "cone"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------------------------------------- ambientação */
function Placeholder({ text, w = 0.8 }: { text: string; w?: number }) {
  const t = useTextTex({ title: text, bg: "#ffffff", fg: "#555", w, h: 0.22, align: "center", size: 0.8 });
  return (
    <mesh position={[0, 0, 0]}>
      <planeGeometry args={[w, 0.22]} />
      <meshBasicMaterial map={t} toneMapped={false} />
    </mesh>
  );
}

function Furniture({ amb, placed, plan, preview, seed, reduce }: { amb: Ambience; placed: Placed[]; plan: Plan; preview: boolean; seed: string; reduce: boolean }) {
  const spots = useMemo(() => furnitureSpots(amb, placed, plan), [amb, placed, plan]);
  const white = <meshStandardMaterial color="#f4f3ef" roughness={0.6} />;
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.z]} rotation={[0, s.across ? Math.PI / 2 : 0, 0]}>
          {s.kind === "bench" && (
            <>
              <mesh position={[0, 0.42, 0]}>
                <boxGeometry args={[0.55, 0.08, 1.8]} />
                <meshStandardMaterial color={amb.dark ? "#5a4330" : "#8a6a4a"} roughness={0.6} />
              </mesh>
              {[-0.7, 0.7].map((z) => (
                <mesh key={z} position={[0, 0.2, z]}>
                  <boxGeometry args={[0.45, 0.4, 0.06]} />
                  <meshStandardMaterial color="#222" metalness={0.5} />
                </mesh>
              ))}
            </>
          )}
          {s.kind === "sofa" && (
            <>
              <mesh position={[0, 0.25, 0]}>
                <boxGeometry args={[0.9, 0.5, 2]} />
                <meshStandardMaterial color={amb.dark ? "#6b2f2a" : "#4f5d6b"} roughness={0.95} />
              </mesh>
              <mesh position={[0.35, 0.6, 0]}>
                <boxGeometry args={[0.2, 0.5, 2]} />
                <meshStandardMaterial color={amb.dark ? "#5c2724" : "#45515d"} roughness={0.95} />
              </mesh>
            </>
          )}
          {s.kind === "sculpture" && <Sculpture seed={seed} amb={amb} reduce={reduce} />}
          {s.kind === "vitrine" && (
            <>
              <mesh position={[0, 0.45, 0]}>
                <boxGeometry args={[0.7, 0.9, 1.4]} />
                {white}
              </mesh>
              <mesh position={[0, 1.2, 0]}>
                <boxGeometry args={[0.66, 0.6, 1.36]} />
                <meshStandardMaterial color="#ffffff" roughness={0.05} metalness={0.1} transparent opacity={0.22} depthWrite={false} />
              </mesh>
              {preview && (
                <group position={[s.x < 0 ? 0.36 : -0.36, 0.7, 0]} rotation={[0, s.x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
                  <Placeholder text="display de produtos" />
                </group>
              )}
            </>
          )}
          {s.kind === "shelf" && (
            <group rotation={[0, s.x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 1.1, 0]}>
                <boxGeometry args={[1.6, 2.2, 0.35]} />
                <meshStandardMaterial color={amb.dark ? "#2b1f18" : "#5b4532"} roughness={0.8} />
              </mesh>
              {[0.35, 0.85, 1.35, 1.85].map((y, k) => (
                <mesh key={y} position={[0, y, 0.12]}>
                  <boxGeometry args={[1.4, 0.32, 0.12]} />
                  <meshStandardMaterial color={["#7a3b2e", "#2f4a5c", "#c9a46a", "#3d4a3a"][k]} roughness={0.9} />
                </mesh>
              ))}
            </group>
          )}
          {s.kind === "plant" && (
            <>
              <mesh position={[0, 0.3, 0]}>
                <cylinderGeometry args={[0.28, 0.22, 0.6, 20]} />
                <meshStandardMaterial color="#e8e4dc" roughness={0.7} />
              </mesh>
              <mesh position={[0, 1.05, 0]}>
                <sphereGeometry args={[0.55, 16, 12]} />
                <meshStandardMaterial color="#4f6b3f" roughness={0.9} />
              </mesh>
            </>
          )}
          {s.kind === "desk" && (
            <group rotation={[0, s.x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 0.5, 0]}>
                <boxGeometry args={[2, 1, 0.7]} />
                <meshStandardMaterial color={amb.trim} roughness={0.5} />
              </mesh>
              <mesh position={[0, 1.02, 0]}>
                <boxGeometry args={[2.1, 0.05, 0.8]} />
                <meshStandardMaterial color="#efe9df" roughness={0.3} />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------ clicar no chão para andar */
function FloorPicker({ ctl, plan, onWalk }: { ctl: Ctl; plan: Plan; onWalk: (x: number, z: number) => void }) {
  const b = walkBounds(plan);
  const ring = useRef<THREE.Mesh>(null);
  const len = b.maxZ + 0.6 - (b.minZ - 1);
  const mid = (b.maxZ + 0.6 + b.minZ - 1) / 2;
  // Só vale quando o chão é o primeiro objeto sob o ponteiro (não um quadro, seta ou móvel).
  const first = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.intersections[0]?.object === e.object;
  const show = (e: ThreeEvent<PointerEvent>) => {
    const r = ring.current;
    if (!r) return;
    const ok = first(e) && !busy(ctl);
    r.visible = ok;
    if (ok) r.position.set(Math.max(b.minX, Math.min(b.maxX, e.point.x)), 0.02, Math.max(b.minZ, Math.min(b.maxZ, e.point.z)));
  };
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.006, mid]}
        onPointerMove={show}
        onPointerOut={() => ring.current && (ring.current.visible = false)}
        onClick={(e) => {
          if (!first(e) || ctl.dragDist > 6) return;
          e.stopPropagation();
          if (ring.current) ring.current.visible = false;
          onWalk(e.point.x, e.point.z);
        }}
      >
        <planeGeometry args={[plan.hw * 2, len]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={3}>
        <ringGeometry args={[0.2, 0.27, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------- setas */
function Arrows({ nodes, cur, onGo }: { nodes: ViewNode[]; cur: number; onGo: (i: number) => void }) {
  const here = nodes[cur];
  const targets = [cur - 1, cur + 1].filter((i) => i >= 0 && i < nodes.length);
  const tex = arrowTexture();
  return (
    <group>
      {targets.map((i) => {
        const n = nodes[i];
        const dx = n.x - here.x;
        const dz = n.z - here.z;
        const len = Math.hypot(dx, dz) || 1;
        const dist = Math.min(1.7, len * 0.6);
        const ang = Math.atan2(-dx, -dz); // 0 = para -z
        return (
          <mesh
            key={n.id}
            position={[here.x + (dx / len) * dist, 0.03, here.z + (dz / len) * dist]}
            rotation={[-Math.PI / 2, 0, ang]}
            onClick={(e) => (e.stopPropagation(), onGo(i))}
            onPointerOver={hover(true)}
            onPointerOut={hover(false)}
          >
            <planeGeometry args={[0.62, 0.62]} />
            <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

/* ---------------------------------------------------------------- holograma */
export function Holo({ p, ctl }: { p: Placed; ctl: Ctl }) {
  const it = p.it;
  const url = it.kind === "art" ? it.img?.url : it.kind === "album" ? it.cover : null;
  const tex = useTex(url);
  const g = useRef<THREE.Group>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const totem = it.kind === "art" && !!it.totem;
  // Emissor: no topo do totem, ou abaixo do quadro na parede.
  const emY = totem ? p.y + (p.h + 0.4) / 2 + 0.06 : p.y - p.h / 2 - 0.25;
  const emX = p.x + p.nx * (totem ? 0 : 0.06);
  const emZ = p.z + p.nz * 0.06;
  const reach = totem ? 0.9 : 1.45;
  const ar = p.w / p.h;
  const hh = Math.min(1.1, 1.5 / ar);
  const hw = hh * ar;
  const beamGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
    return geo;
  }, []);
  useEffect(() => () => beamGeo.dispose(), [beamGeo]);
  const corner = useMemo(() => new THREE.Vector3(), []);
  const big = useRef(0);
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
  const uniforms = mat.uniforms;
  useEffect(() => {
    uniforms.map.value = tex;
    uniforms.hasMap.value = tex ? 1 : 0;
  }, [tex, uniforms]);
  useFrame((s, dt) => {
    if (ctl.holoT0 < 0) ctl.holoT0 = s.clock.elapsedTime;
    const want = ctl.holoBig ? 1 : 0;
    big.current = ctl.reduce ? want : big.current + (want - big.current) * Math.min(1, dt * 5);
    const t = s.clock.elapsedTime - ctl.holoT0;
    const r = ctl.reduce ? 1 : Math.min(1, t / 1.1);
    const e = ease(r);
    uniforms.uTime.value = s.clock.elapsedTime;
    uniforms.uReveal.value = e;
    uniforms.uTrue.value = ctl.holoTrue ? (ctl.reduce ? 1 : Math.min(1, Math.max(0, (t - 1.5) / 0.9))) : 0;
    if (g.current) {
      const out = 0.15 + reach * e;
      const bob = ctl.reduce ? 0 : Math.sin(s.clock.elapsedTime * 1.4) * 0.025 * e;
      const sc = 0.35 + 0.65 * e;
      const nX = p.x + p.nx * out, nY = p.y + (EYE + 0.3 - p.y) * e + bob, nZ = p.z + p.nz * out;
      const b = big.current * e;
      if (b > 0.001) {
        // Ampliado: flutua a 1,6 m da câmera, de frente para o visitante, ocupando ~80% da tela.
        const D = 1.6;
        const yaw = ctl.pose.yaw;
        const cam = s.camera as THREE.PerspectiveCamera;
        const vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
        const vw = vh * (s.size.width / Math.max(1, s.size.height));
        const bs = Math.min((0.72 * vh) / hh, (0.92 * vw) / hw);
        const bX = ctl.pose.x - Math.sin(yaw) * D, bY = ctl.pose.y + bob, bZ = ctl.pose.z - Math.cos(yaw) * D;
        g.current.position.set(nX + (bX - nX) * b, nY + (bY - nY) * b, nZ + (bZ - nZ) * b);
        g.current.rotation.set(0, p.rotY + angDiff(p.rotY, yaw) * b, 0);
        const k = sc + (bs - sc) * b;
        g.current.scale.set(k, k, k);
      } else {
        g.current.position.set(nX, nY, nZ);
        g.current.rotation.set(0, p.rotY, 0);
        g.current.scale.set(sc, sc, sc);
      }
      g.current.updateMatrixWorld();
      // pirâmide: emissor -> 4 cantos
      const ex = emX, ey = emY, ez = emZ;
      const pos = beamGeo.attributes.position as THREE.BufferAttribute;
      const cs = [[-hw / 2, -hh / 2], [hw / 2, -hh / 2], [hw / 2, hh / 2], [-hw / 2, hh / 2]].map(([cx, cy]) => corner.set(cx, cy, 0).applyMatrix4(g.current!.matrixWorld).clone());
      for (let k = 0; k < 4; k++) {
        const c1 = cs[k], c2 = cs[(k + 1) % 4];
        pos.setXYZ(k * 3, ex, ey, ez);
        pos.setXYZ(k * 3 + 1, c1.x, c1.y, c1.z);
        pos.setXYZ(k * 3 + 2, c2.x, c2.y, c2.z);
      }
      pos.needsUpdate = true;
    }
    if (beam.current) beam.current.opacity = 0.09 * e * (1 - uniforms.uTrue.value * 0.6);
  });
  return (
    <group>
      {/* emissor na parede */}
      <mesh position={[emX, emY, emZ]} rotation={totem ? [0, 0, 0] : p.nz ? [(p.nz * Math.PI) / 2, 0, 0] : [0, 0, p.nx > 0 ? -Math.PI / 2 : Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.11, 0.08, 20]} />
        <meshStandardMaterial color="#0f1a22" emissive="#49c6ff" emissiveIntensity={1.4} />
      </mesh>
      {/* feixe: pirâmide de luz do emissor até os cantos do holograma */}
      <mesh geometry={beamGeo} frustumCulled={false}>
        <meshBasicMaterial ref={beam} color="#5fd0ff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={g} rotation={[0, p.rotY, 0]}>
        <mesh material={mat} renderOrder={2} frustumCulled={false}>
          <planeGeometry args={[hw, hh]} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------- mundo */
export function World({
  ctl,
  placed,
  plan,
  show,
  compact,
  holoWork,
  nodes,
  cur,
  selected,
  onSelect,
  onGo,
  onWalk,
  floorSlug,
  floorLabel,
  preview,
  videos,
  fadeRef,
}: {
  ctl: Ctl;
  placed: Placed[];
  plan: Plan;
  show: LedShow;
  /** tela em pé: o painel de LED centraliza a obra */
  compact: boolean;
  holoWork: HoloWork | null;
  nodes: ViewNode[];
  cur: number;
  selected: number | null;
  onSelect: (i: number) => void;
  onGo: (i: number) => void;
  onWalk: (x: number, z: number) => void;
  floorSlug: string;
  floorLabel: string;
  preview: boolean;
  videos: Record<number, HTMLVideoElement>;
  fadeRef: React.RefObject<HTMLDivElement | null>;
}) {
  const amb = ambienceFor(floorSlug);
  const { scene } = useThree();
  useEffect(() => {
    scene.background = new THREE.Color(amb.sky ?? (amb.dark ? "#121116" : "#e9e6df"));
    scene.fog = new THREE.Fog(amb.sky ?? (amb.dark ? "#121116" : "#efece6"), plan.room ? 22 : 14, plan.room ? 70 : 46);
  }, [scene, amb, plan]);
  const sel = selected !== null ? placed[selected] : null;
  return (
    <>
      <Rig ctl={ctl} fadeRef={fadeRef} />
      <hemisphereLight args={[amb.light, amb.dark ? "#3a2c20" : "#bfb6a6", amb.dark ? 1.0 : 1.1]} />
      <ambientLight intensity={amb.dark ? 0.4 : plan.room ? 1.1 : 0.45} />
      <directionalLight position={[2, 6, 3]} intensity={amb.dark ? 0.35 : 0.8} color={amb.light} />
      <Room amb={amb} plan={plan} floorLabel={floorLabel} />
      {plan.room && <NeonFloor plan={plan} show={show} reduce={ctl.reduce} />}
      <Elevator ctl={ctl} dark={amb.dark} />
      <Furniture amb={amb} placed={placed} plan={plan} preview={preview} seed={floorSlug} reduce={ctl.reduce} />
      {placed.map((p) =>
        p.it.kind === "led" ? (
          <Led key={p.idx} p={p} show={show} ctl={ctl} compact={compact} onSelect={onSelect} />
        ) : p.it.kind === "holo" ? (
          holoWork && <CenterHolo key={p.idx} p={p} work={holoWork} reduce={ctl.reduce} onSelect={onSelect} />
        ) : p.it.kind === "art" && p.it.totem ? (
          <Totem key={p.idx} p={p} amb={amb} selected={selected === p.idx} onSelect={onSelect} />
        ) : p.it.kind === "art" || p.it.kind === "album" ? (
          <Frame key={p.idx} p={p} amb={amb} selected={selected === p.idx} onSelect={onSelect} />
        ) : p.it.kind === "link" && p.it.img !== undefined ? (
          <Portal key={p.idx} p={p} amb={amb} selected={selected === p.idx} onSelect={onSelect} />
        ) : p.it.kind === "tv" ? (
          <Tv key={p.idx} p={p} amb={amb} selected={selected === p.idx} onSelect={onSelect} video={videos[p.idx] ?? null} />
        ) : (
          <Card key={p.idx} p={p} amb={amb} selected={selected === p.idx} onSelect={onSelect} />
        ),
      )}
      {selected === null && <FloorPicker ctl={ctl} plan={plan} onWalk={onWalk} />}
      {selected === null && <Arrows nodes={nodes} cur={cur} onGo={onGo} />}
      {sel && (sel.it.kind === "art" || sel.it.kind === "album") && <Holo key={sel.idx} p={sel} ctl={ctl} />}
    </>
  );
}
