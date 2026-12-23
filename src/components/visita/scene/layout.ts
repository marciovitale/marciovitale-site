import type { WallItem } from "@/modules/visita/types";

/**
 * Planta de um pavimento em metros. Câmera olha para -z com yaw 0.
 * O elevador fica atrás da entrada (z > 0); o corredor segue para -z até a parede do fundo.
 */
export const HW = 4; // meia largura do corredor
export const H = 4.2; // pé-direito
export const EYE = 1.6;
export const ELEV_WALL = 1.5; // parede com as portas do elevador
export const CAR_Z = 3; // posição da câmera dentro do elevador
export const START_Z = -1.4;

export const zOf = (d: number) => START_Z - 1.6 - (d - 650) / 100;

export type Placed = {
  it: WallItem;
  idx: number;
  /** centro na parede */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** rotação da peça: parede esquerda olha para +x */
  rotY: number;
  /** vetor normal (para fora da parede) em x */
  nx: number;
};

export type ViewNode = {
  id: string;
  x: number;
  z: number;
  yaw: number;
  label: string;
  item?: number;
  /** inclinação do olhar ao chegar (vitrines pedem olhar para baixo) */
  pitch?: number;
  /** parada num display de acrílico (totem ou vitrine) */
  display?: boolean;
};

const SIZE = (it: WallItem): [number, number] => {
  switch (it.kind) {
    case "art":
      return [it.w / 170, it.h / 170];
    case "album":
      return [1.5, 1.5];
    case "tv":
      return [2.6, 1.46];
    case "spotify":
      return [2, 1.3];
    case "link":
      return it.img !== undefined ? [2.1, 2.05] : [1.7, 1.05];
    default:
      return [1.7, 1.05];
  }
};

export function place(items: WallItem[]): Placed[] {
  return items.map((it, idx) => {
    const [w, h] = SIZE(it);
    const left = it.side === "L";
    if (it.kind === "art" && it.totem) {
      // Totem: peça em pé, afastada da parede, voltada para o centro do salão.
      return { it, idx, x: left ? -(HW - 0.9) : HW - 0.9, y: 0.55 + h / 2, z: zOf(it.d), w, h, rotY: left ? Math.PI / 2 : -Math.PI / 2, nx: left ? 1 : -1 };
    }
    const y = it.kind === "link" && it.img !== undefined ? 1.75 : it.kind === "plaque" || it.kind === "link" ? 1.55 : it.kind === "tv" ? 1.85 : 1.7;
    return { it, idx, x: left ? -HW + 0.06 : HW - 0.06, y, z: zOf(it.d), w, h, rotY: left ? Math.PI / 2 : -Math.PI / 2, nx: left ? 1 : -1 };
  });
}

export function corridorEnd(placed: Placed[]): number {
  const last = placed.reduce((m, p) => Math.min(m, p.z), START_Z);
  return Math.min(last - 4, -14);
}

/** Pontos de parada (Street View): entrada, frente de cada peça, vitrines de acrílico e passagens no corredor. */
export function viewNodes(placed: Placed[], amb?: Ambience): ViewNode[] {
  const nodes: ViewNode[] = [{ id: "start", x: 0, z: START_Z, yaw: 0, label: "Entrada" }];
  if (amb) {
    furnitureSpots(amb, placed, corridorEnd(placed)).forEach((s, i) => {
      if (s.kind !== "vitrine") return;
      const side = Math.sign(s.x) || 1;
      // Em pé do lado do corredor, olhando a vitrine de cima.
      nodes.push({ id: `v${i}`, x: s.x - side * 1.55, z: s.z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, pitch: -0.32, label: "Display de acrílico", display: true });
    });
  }
  for (const p of placed) {
    if (p.it.kind === "plaque") continue;
    const dist = p.it.kind === "art" && p.it.totem ? 3.1 : p.it.kind === "tv" ? 2.9 : p.it.kind === "art" || p.it.kind === "album" ? 3.3 + Math.max(0, p.h - 1.6) : p.it.kind === "link" && p.it.img !== undefined ? 3.4 : 2.3;
    const totem = p.it.kind === "art" && !!p.it.totem;
    nodes.push({ id: `i${p.idx}`, x: p.x + p.nx * dist, z: p.z, yaw: p.nx > 0 ? Math.PI / 2 : -Math.PI / 2, label: "title" in p.it ? p.it.title : "Spotify", item: p.idx, display: totem || undefined });
  }
  nodes.sort((a, b) => b.z - a.z);
  // Passagens quando duas paradas ficam muito longe.
  const out: ViewNode[] = [];
  nodes.forEach((n, i) => {
    out.push(n);
    const next = nodes[i + 1];
    if (next && n.z - next.z > 5) {
      const steps = Math.floor((n.z - next.z) / 4);
      for (let s = 1; s <= steps; s++) out.push({ id: `c${i}-${s}`, x: 0, z: n.z - ((n.z - next.z) * s) / (steps + 1), yaw: 0, label: "Corredor" });
    }
  });
  const end = corridorEnd(placed);
  const lastZ = out[out.length - 1].z;
  if (lastZ - (end + 2.5) > 2) out.push({ id: "end", x: 0, z: end + 2.5, yaw: 0, label: "Fim do corredor" });
  return out;
}

export type Ambience = {
  floor: string;
  floorRough: number;
  wall: string;
  ceiling: string;
  trim: string;
  light: string;
  sky?: string;
  dark?: boolean;
  /** peças de ambientação: bancos, vitrines (merchandising), estantes, plantas e UMA escultura abstrata */
  furniture: ("bench" | "sculpture" | "vitrine" | "shelf" | "plant" | "sofa" | "desk")[];
};

export const AMBIENCE: Record<string, Ambience> = {
  terreo: { floor: "#d9d3c7", floorRough: 0.35, wall: "#f1efe9", ceiling: "#f7f5f0", trim: "#2d2c47", light: "#fff3e0", furniture: ["desk", "plant", "bench", "vitrine", "sculpture"] },
  colecoes: { floor: "#bdb3a3", floorRough: 0.5, wall: "#eeece6", ceiling: "#faf9f5", trim: "#2d2c47", light: "#fff4e2", furniture: ["bench", "plant", "sculpture", "bench"] },
  colecao: { floor: "#cfc6b8", floorRough: 0.55, wall: "#f4f2ec", ceiling: "#fbfaf7", trim: "#1d1d1d", light: "#fff6e8", furniture: ["bench", "sculpture", "bench"] },
  destaques: { floor: "#cfc6b8", floorRough: 0.55, wall: "#f6f5f1", ceiling: "#fbfaf7", trim: "#1d1d1d", light: "#fff6e8", furniture: ["bench", "vitrine", "sculpture", "bench"] },
  musica: { floor: "#3a2b22", floorRough: 0.6, wall: "#3d3b47", ceiling: "#26252d", trim: "#c9a46a", light: "#ffd9a0", dark: true, furniture: ["sofa", "shelf", "sculpture", "vitrine", "sofa"] },
  palavras: { floor: "#7a5a3d", floorRough: 0.65, wall: "#e6e0d2", ceiling: "#f4f0e6", trim: "#3d4a3a", light: "#ffefd2", furniture: ["shelf", "bench", "sculpture", "shelf", "plant", "shelf"] },
  gestao: { floor: "#8e9497", floorRough: 0.4, wall: "#e8ebec", ceiling: "#f5f7f8", trim: "#2d2c47", light: "#f3f7ff", furniture: ["desk", "plant", "sculpture", "sofa", "vitrine"] },
  terraco: { floor: "#b8ad98", floorRough: 0.8, wall: "#f2efe6", ceiling: "#ffffff", trim: "#5b6b4c", light: "#fff8ea", sky: "#a9c7e0", furniture: ["plant", "bench", "sculpture", "plant", "bench", "plant"] },
};

export const ambienceFor = (slug: string): Ambience => AMBIENCE[slug] ?? (slug.startsWith("colecao-") ? AMBIENCE.colecao : AMBIENCE.destaques);

export type Spot = { kind: Ambience["furniture"][number]; x: number; z: number };

/** Distribui os móveis pelo corredor, alternando os lados, longe das paredes ocupadas. */
export function furnitureSpots(amb: Ambience, placed: Placed[], end: number): Spot[] {
  const out: Spot[] = [];
  const n = amb.furniture.length;
  // O salão dos totens fica livre: os móveis param antes do primeiro totem.
  const totemZ = placed.filter((p) => p.it.kind === "art" && p.it.totem).reduce((m, p) => Math.max(m, p.z), -Infinity);
  const stop = Number.isFinite(totemZ) ? Math.max(totemZ + 2, end + 4) : end + 4;
  amb.furniture.forEach((kind, i) => {
    const z = -3.6 + (stop - -3.6) * ((i + 0.5) / n);
    const center = kind === "bench" || kind === "sofa";
    const side = i % 2 ? 1 : -1;
    const near = placed.some((p) => Math.abs(p.z - z) < 1.4 && Math.sign(p.x) === side);
    out.push({ kind, x: center ? 0 : (near ? -side : side) * (HW - 1.0), z });
  });
  return out;
}

/** Limites onde o visitante pode ficar de pé (longe das paredes e dos móveis). */
export function walkBounds(placed: Placed[]) {
  return { minX: -(HW - 0.7), maxX: HW - 0.7, maxZ: START_Z + 0.4, minZ: corridorEnd(placed) + 1.2 };
}
