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
  /** vetor normal (para fora da parede), em x e z */
  nx: number;
  nz: number;
  /** quadro numa parede solta: etiqueta embaixo, porque ao lado não cabe */
  free?: boolean;
};

/** Obstáculo retangular no piso: parede solta ou base do holograma. */
export type Block = { x: number; z: number; w: number; t: number };

/** Dimensões de um pavimento: corredor (padrão) ou sala das obras (com painel de LED). */
export type Plan = { room: boolean; hw: number; h: number; end: number; walls: Block[]; blocks: Block[] };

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
    case "led":
      return [ROOM.ledW, ROOM.ledH];
    case "holo":
      return [1.5, 1.5];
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
      return { it, idx, x: left ? -(HW - 0.9) : HW - 0.9, y: 0.55 + h / 2, z: zOf(it.d), w, h, rotY: left ? Math.PI / 2 : -Math.PI / 2, nx: left ? 1 : -1, nz: 0 };
    }
    const y = it.kind === "link" && it.img !== undefined ? 1.75 : it.kind === "plaque" || it.kind === "link" ? 1.55 : it.kind === "tv" ? 1.85 : 1.7;
    return { it, idx, x: left ? -HW + 0.06 : HW - 0.06, y, z: zOf(it.d), w, h, rotY: left ? Math.PI / 2 : -Math.PI / 2, nx: left ? 1 : -1, nz: 0 };
  });
}

/* ------------------------------------------------------- sala das obras */
/**
 * Croquis do autor (2026-12-27): quadros nas duas paredes longas, duas paredes soltas com quadro nas duas faces,
 * elevador numa parede curta, painel de LED na oposta e, ao sair do elevador, o holograma de uma obra com o painel ao fundo.
 * As paredes soltas ficam uma de cada lado do eixo para não tapar o painel de quem chega.
 */
export const ROOM = { hw: 6.2, h: 5, ledW: 8.2, ledH: 3.42, ledY: 2.85, rows: 4, row0: -3.2, pitch: 5.4, wallH: 3.3, wallT: 0.3 };
const WALLS: Block[] = [
  { x: -2.9, z: -5.9, w: 3, t: ROOM.wallT },
  { x: 3.5, z: -11.3, w: 3, t: ROOM.wallT },
];
export const HOLO_POS: Block = { x: 0, z: -4, w: 1.3, t: 0.7 };
const rowZ = (r: number) => ROOM.row0 - r * ROOM.pitch;

type Slot = { x: number; z: number; rotY: number; nx: number; nz: number; free?: boolean };
const sideSlot = (s: -1 | 1, row: number): Slot => ({ x: s * (ROOM.hw - 0.06), z: rowZ(row), rotY: -s * (Math.PI / 2), nx: -s, nz: 0 });
const faceSlot = (i: number, f: -1 | 1): Slot => ({ x: WALLS[i].x, z: WALLS[i].z + f * (ROOM.wallT / 2), rotY: f > 0 ? 0 : Math.PI, nx: 0, nz: f, free: true });

/** Lugares das obras na ordem do percurso: 8 nas paredes longas e 4 nas soltas; acima de 12, mais fileiras. */
function artSlots(n: number): Slot[] {
  const out = [faceSlot(0, 1), sideSlot(-1, 0), sideSlot(1, 0), faceSlot(1, 1), sideSlot(1, 1), sideSlot(-1, 1), faceSlot(0, -1), sideSlot(-1, 2), sideSlot(1, 2), faceSlot(1, -1), sideSlot(1, 3), sideSlot(-1, 3)];
  for (let r = ROOM.rows; out.length < n; r++) out.push(sideSlot(-1, r), sideSlot(1, r));
  return out;
}

function placeRoom(items: WallItem[]): { placed: Placed[]; plan: Plan } {
  const isTotem = (it: WallItem) => it.kind === "art" && !!it.totem;
  const arts = items.filter((it) => it.kind === "art" && !it.totem).length;
  const totems = items.filter(isTotem).length;
  const lastRow = rowZ(Math.max(ROOM.rows, Math.ceil((arts - 4) / 2)) - 1);
  const totemZ = (k: number) => lastRow - 3.4 - Math.floor(k / 2) * 2.8;
  const end = totems ? totemZ(totems - 1) - 3.4 : lastRow - 3.6;
  const slots = artSlots(arts);
  let a = 0;
  let t = 0;
  let door = 0;
  let flank = 0;
  const placed = items.map((it, idx): Placed => {
    const [w, h] = SIZE(it);
    if (it.kind === "led") return { it, idx, x: 0, y: ROOM.ledY, z: end + 0.1, w, h, rotY: 0, nx: 0, nz: 1 };
    if (it.kind === "holo") return { it, idx, x: HOLO_POS.x, y: 1.2, z: HOLO_POS.z, w, h, rotY: 0, nx: 0, nz: 1 };
    if (isTotem(it)) {
      const s = t % 2 ? 1 : -1;
      return { it, idx, x: s * (ROOM.hw - 1.1), y: 0.55 + h / 2, z: totemZ(t++), w, h, rotY: -s * (Math.PI / 2), nx: -s, nz: 0 };
    }
    if (it.kind === "art") return { it, idx, y: 1.7, w, h, ...slots[a++] };
    if (it.kind === "link" && it.at === "led") {
      const s = flank++ % 2 ? -1 : 1;
      return { it, idx, x: s * (ROOM.hw - 1.02), y: 1.55, z: end + 0.06, w: 1.6, h, rotY: 0, nx: 0, nz: 1 };
    }
    // Placa e atalhos: na parede do elevador, dos dois lados da porta.
    const x = [2.25, -2.25, 4.4, -4.4][door++ % 4];
    return { it, idx, x, y: 1.55, z: ELEV_WALL - 0.06, w, h, rotY: Math.PI, nx: 0, nz: -1 };
  });
  return { placed, plan: { room: true, hw: ROOM.hw, h: ROOM.h, end, walls: WALLS, blocks: [...WALLS, HOLO_POS] } };
}

export function layoutFloor(items: WallItem[]): { placed: Placed[]; plan: Plan } {
  if (items.some((it) => it.kind === "led")) return placeRoom(items);
  const placed = place(items);
  return { placed, plan: { room: false, hw: HW, h: H, end: corridorEnd(placed), walls: [], blocks: [] } };
}

/** Distância para ver o painel inteiro; no celular em pé, o mais longe que a sala permite. */
export function ledDistance(plan: Plan, aspect: number): number {
  const half = Math.tan((68 * Math.PI) / 360) * aspect;
  const free = Math.min(...plan.walls.map((b) => b.z - b.t / 2)) - plan.end - 0.9;
  return Math.min(free, Math.max(4.8, (ROOM.ledW / 2 + 0.25) / half));
}

/** Distância em que o painel ocupa a tela inteira, sem cortar. */
export function ledFill(plan: Plan, aspect: number): number {
  const v = Math.tan((68 * Math.PI) / 360);
  return Math.min(ledDistance(plan, 0.1), 0.15 + 1.02 * Math.max(ROOM.ledH / 2 / v, ROOM.ledW / 2 / (v * aspect)));
}

/** Tapete no piso: centro, largura, comprimento e giro em torno do eixo vertical. */
export type Rug = { url: string; x: number; z: number; w: number; l: number; rot: number };
const rugUrl = (name: string) => `/media/galeria/tapetes/${name}.jpg`;

/** Tapetes espalhados pela sala das obras, com leves desalinhos, sem encostar nas paredes soltas nem uns nos outros. */
export function roomRugs(plan: Plan): Rug[] {
  if (!plan.room) return [];
  return [
    { url: rugUrl("carmim"), x: 0, z: -3.7, w: 2.1, l: 3.73, rot: 0 },
    { url: rugUrl("turquesa"), x: 3.3, z: -7.3, w: 2.2, l: 3.97, rot: 0.22 },
    { url: rugUrl("heriz"), x: -2.7, z: -9.7, w: 2.7, l: 4, rot: -0.3 },
    { url: rugUrl("mandala"), x: 3.5, z: -14.6, w: 2.5, l: 3.75, rot: -0.16 },
    { url: rugUrl("cupula"), x: -0.7, z: -14.4, w: 2.9, l: 3.87, rot: 0.1 },
    { url: rugUrl("carmim"), x: 0, z: plan.end + 3.2, w: 2.3, l: 4.09, rot: Math.PI / 2 },
  ];
}

/* ------------------------------------------------------------- caminhos */
const GAP = 0.5; // folga entre o visitante e os obstáculos

function crosses(ax: number, az: number, bx: number, bz: number, b: Block, gap: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, c, half] of [[ax, bx - ax, b.x, b.w / 2 + gap], [az, bz - az, b.z, b.t / 2 + gap]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p - c) >= half) return false;
      continue;
    }
    const u = (c - half - p) / d;
    const v = (c + half - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1 - 1e-6;
}

/** Menor caminho entre dois pontos contornando os obstáculos (grafo de visibilidade pelos cantos). */
export function route(from: [number, number], to: [number, number], plan: Plan): [number, number][] {
  const pts: [number, number][] = [from, to];
  for (const b of plan.blocks)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push([b.x + sx * (b.w / 2 + GAP + 0.02), b.z + sz * (b.t / 2 + GAP + 0.02)]);
  const cost = pts.map((_, i) => (i ? Infinity : 0));
  const prev = pts.map(() => -1);
  const done = new Set<number>();
  for (;;) {
    let i = -1;
    cost.forEach((c, k) => {
      if (!done.has(k) && Number.isFinite(c) && (i < 0 || c < cost[i])) i = k;
    });
    if (i < 0) return [from, to]; // sem caminho (ponto dentro de um obstáculo): vai direto
    if (i === 1) break;
    done.add(i);
    pts.forEach((q, k) => {
      const c = cost[i] + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]);
      if (c < cost[k] && !plan.blocks.some((b) => crosses(pts[i][0], pts[i][1], q[0], q[1], b, GAP))) {
        cost[k] = c;
        prev[k] = i;
      }
    });
  }
  const out: [number, number][] = [];
  for (let i = 1; i >= 0; i = prev[i]) out.unshift(pts[i]);
  return out;
}

/** Tira um ponto de dentro de um obstáculo, para a face mais próxima. */
export function pushOut(x: number, z: number, plan: Plan): [number, number] {
  for (const b of plan.blocks) {
    const dx = x - b.x;
    const dz = z - b.z;
    const ox = b.w / 2 + GAP + 0.05 - Math.abs(dx);
    const oz = b.t / 2 + GAP + 0.05 - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (oz <= ox) z += (dz < 0 ? -1 : 1) * oz;
    else x += (dx < 0 ? -1 : 1) * ox;
  }
  return [x, z];
}

/** Peça mais próxima que se vê de frente a partir do ponto (nunca a do outro lado de uma parede solta). */
export function nearestPiece(x: number, z: number, placed: Placed[], plan: Plan): { p: Placed; d: number } | null {
  let best: { p: Placed; d: number } | null = null;
  for (const p of placed) {
    if (p.it.kind === "plaque") continue;
    // Distância até a largura da peça: o painel de LED é largo demais para contar só o centro.
    const half = p.it.kind === "led" ? p.w / 2 : 0;
    const px = p.x + Math.max(-half, Math.min(half, x - p.x));
    const d = Math.hypot(px - x, p.z - z);
    if (best && d >= best.d) continue;
    if (plan.room) {
      const front = (x - p.x) * p.nx + (z - p.z) * p.nz;
      const solid = !(p.it.kind === "art" && p.it.totem);
      if (solid && front <= 0) continue;
      if (plan.walls.some((b) => crosses(x, z, px + p.nx * 0.05, p.z + p.nz * 0.05, b, 0))) continue;
    }
    best = { p, d };
  }
  return best;
}

export function corridorEnd(placed: Placed[]): number {
  const last = placed.reduce((m, p) => Math.min(m, p.z), START_Z);
  return Math.min(last - 4, -14);
}

/** Pontos de parada (Street View): entrada, frente de cada peça, vitrines de acrílico e passagens no corredor. */
export function viewNodes(placed: Placed[], amb: Ambience | undefined, plan: Plan, aspect = 1.6): ViewNode[] {
  if (plan.room) return roomNodes(placed, amb, plan, aspect);
  const nodes: ViewNode[] = [{ id: "start", x: 0, z: START_Z, yaw: 0, label: "Entrada" }];
  if (amb) {
    furnitureSpots(amb, placed, plan).forEach((s, i) => {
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
  const end = plan.end;
  const lastZ = out[out.length - 1].z;
  if (lastZ - (end + 2.5) > 2) out.push({ id: "end", x: 0, z: end + 2.5, yaw: 0, label: "Fim do corredor" });
  return out;
}

/** Paradas da sala das obras, na ordem do percurso; termina no painel de LED. */
function roomNodes(placed: Placed[], amb: Ambience | undefined, plan: Plan, aspect: number): ViewNode[] {
  const holo = placed.find((p) => p.it.kind === "holo");
  const nodes: ViewNode[] = [{ id: "start", x: 0, z: START_Z, yaw: 0, pitch: -0.06, label: holo ? "Entrada: holograma central e painel de LED ao fundo" : "Entrada", item: holo?.idx }];
  const front = (p: Placed, dist: number, extra: Partial<ViewNode> = {}): ViewNode => ({
    id: `i${p.idx}`,
    x: p.x + p.nx * dist,
    z: p.z + p.nz * dist,
    yaw: Math.atan2(p.nx, p.nz),
    label: "title" in p.it ? p.it.title : "",
    item: p.idx,
    ...extra,
  });
  for (const p of placed) if (p.it.kind === "art" && !p.it.totem) nodes.push(front(p, 3.3 + Math.max(0, p.h - 1.6)));
  if (amb)
    furnitureSpots(amb, placed, plan).forEach((s, i) => {
      if (s.kind !== "vitrine") return;
      const side = Math.sign(s.x) || 1;
      nodes.push({ id: `v${i}`, x: s.x - side * 1.55, z: s.z, yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, pitch: -0.32, label: "Display de acrílico", display: true });
    });
  for (const p of placed) if (p.it.kind === "art" && p.it.totem) nodes.push(front(p, 3.1, { display: true }));
  for (const p of placed)
    if (p.it.kind === "led") {
      const dist = ledDistance(plan, aspect);
      nodes.push(front(p, dist, { pitch: Math.atan2(p.y - EYE, dist) }));
    }
  for (const p of placed) if (p.it.kind === "link" && p.it.at === "led") nodes.push(front(p, 2.3));
  return nodes;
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

export type Spot = { kind: Ambience["furniture"][number]; x: number; z: number; /** banco atravessado, de frente para o painel de LED */ across?: boolean };

/** Distribui os móveis pelo corredor, alternando os lados, longe das paredes ocupadas. */
export function furnitureSpots(amb: Ambience, placed: Placed[], plan: Plan): Spot[] {
  if (plan.room) {
    // Sala das obras: escultura e vitrine entre as duas últimas fileiras, banco diante do painel.
    const z = rowZ(ROOM.rows - 1) + ROOM.pitch / 2;
    const out: Spot[] = [{ kind: "bench", x: 0, z: plan.end + 6.6, across: true }];
    if (amb.furniture.includes("sculpture")) out.push({ kind: "sculpture", x: -(plan.hw - 0.9), z });
    if (amb.furniture.includes("vitrine")) out.push({ kind: "vitrine", x: plan.hw - 0.9, z });
    return out;
  }
  const end = plan.end;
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
export function walkBounds(plan: Plan) {
  return { minX: -(plan.hw - 0.7), maxX: plan.hw - 0.7, maxZ: START_Z + 0.4, minZ: plan.end + 1.2 };
}
