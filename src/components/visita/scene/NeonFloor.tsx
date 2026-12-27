"use client";
/* eslint-disable react-hooks/immutability -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { LedShow } from "../led-show";
import { ELEV_WALL, roomRugs, type Plan, type Rug } from "./layout";
import { fringeTexture, loadTexture } from "./textures";

const VS = `varying vec2 vPos; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vPos = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** Cor do neon em cada ponto da sala: ciano, violeta e magenta que correm devagar em direção ao painel. */
const COLOR = `
uniform float uTime;
vec3 neon(vec2 p){
  float t = 0.5 + 0.5 * sin(p.y * 0.42 + p.x * 0.16 + uTime * 0.5);
  vec3 c = mix(vec3(0.02, 0.75, 1.0), vec3(0.45, 0.12, 1.0), smoothstep(0.0, 0.5, t));
  return mix(c, vec3(1.0, 0.06, 0.55), smoothstep(0.5, 1.0, t));
}`;

const floorShader = (boxes: number) => `
#define BOXES ${boxes}
varying vec2 vPos;
uniform float uBeat, uEnd, uPulse;
uniform vec2 uCenter, uHalf;
uniform vec4 uBox[BOXES]; // x, z, meia largura, meio comprimento
uniform float uRot[BOXES];
${COLOR}
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
/* Tubo de luz: núcleo quase branco e halo largo. */
vec4 tube(float d){ d = abs(d); return vec4(smoothstep(0.028, 0.012, d), exp(-d * 9.0) * 0.42 + exp(-d * 2.4) * 0.13, 0.0, 0.0); }
void main(){
  float beat = exp(-3.0 * fract(uBeat)) * uPulse;
  vec2 l = tube(box(vPos - uCenter, uHalf, 0.5)).xy;
  for (int i = 0; i < BOXES; i++) {
    float s = sin(uRot[i]), c = cos(uRot[i]);
    vec2 q = vPos - uBox[i].xy;
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    l = max(l, tube(box(q, uBox[i].zw, 0.06)).xy);
  }
  vec3 col = neon(vPos);
  vec3 o = mix(col, vec3(1.0), 0.55) * l.x + col * l.y * (0.9 + 0.25 * beat);
  // malha do piso: acende em ondas que saem do painel, uma a cada compasso
  vec2 g = abs(fract(vPos / 1.2) - 0.5) * 1.2;
  float w = max(fwidth(vPos.x), fwidth(vPos.y));
  float m = 1.0 - smoothstep(0.012, 0.012 + w * 1.5, 0.6 - max(g.x, g.y));
  float front = length(vPos - vec2(0.0, uEnd)) - mod(uBeat, 8.0) * 3.6;
  o += col * m * (0.07 + 0.7 * uPulse * exp(-abs(front) * 0.9)) * clamp(0.03 / w, 0.0, 1.0);
  gl_FragColor = vec4(o, 1.0);
  #include <colorspace_fragment>
}`;

const WALL_FS = `
varying vec2 vPos; varying vec2 vUv;
${COLOR}
void main(){ gl_FragColor = vec4(neon(vPos), pow(1.0 - vUv.y, 2.2) * 0.6);
  #include <colorspace_fragment>
}`;

function RugMesh({ rug, y }: { rug: Rug; y: number }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let alive = true;
    void loadTexture(rug.url).then((t) => {
      if (!t || !alive) return;
      t.anisotropy = 8; // o piso é visto quase de lado
      setTex(t);
    });
    return () => {
      alive = false;
    };
  }, [rug.url]);
  if (!tex) return null;
  return (
    <group position={[rug.x, y, rug.z]} rotation={[0, rug.rot, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[rug.w, rug.l]} />
        <meshStandardMaterial map={tex} roughness={1} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, s > 0 ? Math.PI : 0]} position={[0, 0, s * (rug.l / 2 + 0.05)]}>
          <planeGeometry args={[rug.w, 0.1]} />
          <meshStandardMaterial map={fringeTexture()} transparent roughness={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Piso da sala das obras: neon no contorno da sala, das paredes soltas e dos tapetes persas. */
export function NeonFloor({ plan, show, reduce }: { plan: Plan; show: LedShow; reduce: boolean }) {
  const rugs = useMemo(() => roomRugs(plan), [plan]);
  const len = ELEV_WALL - plan.end;
  const mid = (ELEV_WALL + plan.end) / 2;
  const [floor, wall] = useMemo(() => {
    const boxes = [
      ...rugs.map((r) => ({ v: new THREE.Vector4(r.x, r.z, r.w / 2 + 0.12, r.l / 2 + 0.2), rot: r.rot })),
      ...plan.walls.map((b) => ({ v: new THREE.Vector4(b.x, b.z, b.w / 2 + 0.14, b.t / 2 + 0.14), rot: 0 })),
    ];
    const time = { value: 0 };
    const opts = { vertexShader: VS, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending };
    return [
      new THREE.ShaderMaterial({
        ...opts,
        fragmentShader: floorShader(boxes.length),
        uniforms: {
          uTime: time, uBeat: { value: 0 }, uPulse: { value: 0 }, uEnd: { value: plan.end },
          uCenter: { value: new THREE.Vector2(0, mid) }, uHalf: { value: new THREE.Vector2(plan.hw - 0.3, len / 2 - 0.3) },
          uBox: { value: boxes.map((b) => b.v) }, uRot: { value: boxes.map((b) => b.rot) },
        },
      }),
      new THREE.ShaderMaterial({ ...opts, blending: THREE.NormalBlending, fragmentShader: WALL_FS, uniforms: { uTime: time } }),
    ];
  }, [rugs, plan, mid, len]);
  useEffect(
    () => () => {
      floor.dispose();
      wall.dispose();
    },
    [floor, wall],
  );
  useFrame((_, dt) => {
    if (reduce) return;
    floor.uniforms.uTime.value += Math.min(dt, 0.1); // o mesmo objeto alimenta as paredes
    floor.uniforms.uBeat.value = show.t * 2;
    floor.uniforms.uPulse.value = show.playing ? 1 : 0;
  });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, mid]} material={floor}>
        <planeGeometry args={[plan.hw * 2, len]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (plan.hw - 0.045), 0.7, mid]} rotation={[0, -s * (Math.PI / 2), 0]} material={wall}>
          <planeGeometry args={[len, 1.4]} />
        </mesh>
      ))}
      {rugs.map((r, i) => (
        <RugMesh key={i} rug={r} y={0.012 + i * 0.0015} />
      ))}
    </group>
  );
}
