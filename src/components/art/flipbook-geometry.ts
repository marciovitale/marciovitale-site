/**
 * Geometria da virada de página do flipbook (dobra de papel em 2D).
 *
 * O ponto da folha que o leitor segura (P0) acompanha o cursor (P). A linha de dobra é a mediatriz
 * do segmento P0–P: tudo do lado de P0 é refletido sobre ela e mostra o verso da folha. A folha fica
 * presa na lombada, então os dois cantos da lombada nunca se movem (P é mantido dentro dos círculos
 * centrados neles). Coordenadas em px do contêiner do livro, x para a direita, y para baixo.
 */

export type Vec = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Fold = { mid: Vec; normal: Vec; dir: Vec };

const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
const scale = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k });
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
const len = (a: Vec) => Math.hypot(a.x, a.y);

/** Mantém P a uma distância dos cantos da lombada que não ultrapasse a de P0 (a folha não estica). */
export function constrainToSpine(p: Vec, p0: Vec, spineX: number, height: number): Vec {
  let q = p;
  const anchors = [{ x: spineX, y: 0 }, { x: spineX, y: height }];
  for (let pass = 0; pass < 3; pass++) {
    for (const s of anchors) {
      const r = len(sub(p0, s));
      const d = sub(q, s);
      const dl = len(d);
      if (dl > r && dl > 0) q = add(s, scale(d, r / dl));
    }
  }
  return q;
}

/** Linha de dobra: passa pelo ponto médio de P0–P, normal apontando para o lado de P0 (o lado que dobra). */
export function foldLine(p0: Vec, p: Vec): Fold | null {
  const n = sub(p0, p);
  const l = len(n);
  if (l < 0.5) return null;
  const normal = scale(n, 1 / l);
  return { mid: scale(add(p0, p), 0.5), normal, dir: { x: -normal.y, y: normal.x } };
}

/** Recorta um polígono convexo pelo semiplano (Q - mid)·normal * side >= 0 (Sutherland–Hodgman). */
export function clipPolygon(poly: Vec[], fold: Fold, side: 1 | -1): Vec[] {
  const out: Vec[] = [];
  const f = (q: Vec) => dot(sub(q, fold.mid), fold.normal) * side;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

export const rectPolygon = (r: Rect): Vec[] => [
  { x: r.x, y: r.y },
  { x: r.x + r.w, y: r.y },
  { x: r.x + r.w, y: r.y + r.h },
  { x: r.x, y: r.y + r.h },
];

export function reflect(q: Vec, fold: Fold): Vec {
  const d = dot(sub(q, fold.mid), fold.normal);
  return sub(q, scale(fold.normal, 2 * d));
}

/** Espelha um ponto sobre a lombada (posição de um ponto da folha quando ela está totalmente virada). */
export const mirrorSpine = (q: Vec, spineX: number): Vec => ({ x: 2 * spineX - q.x, y: q.y });

/**
 * Matriz CSS (a, b, c, d, e, f) que leva o verso da folha, desenhado na posição em que fica depois de
 * virado, até onde ele aparece durante a dobra: primeiro espelha na lombada, depois reflete na dobra.
 */
export function backMatrix(fold: Fold, spineX: number): [number, number, number, number, number, number] {
  const { x: nx, y: ny } = fold.normal;
  // Reflexão linear sobre a linha de dobra: I - 2 n nᵀ.
  const r11 = 1 - 2 * nx * nx;
  const r12 = -2 * nx * ny;
  const r22 = 1 - 2 * ny * ny;
  // Composição com o espelho x -> 2·spineX - x.
  const a = -r11;
  const b = -r12;
  const c = r12;
  const d = r22;
  const m = fold.mid;
  const e = r11 * 2 * spineX + m.x - (r11 * m.x + r12 * m.y);
  const f = r12 * 2 * spineX + m.y - (r12 * m.x + r22 * m.y);
  return [a, b, c, d, e, f];
}

export const polygonCss = (poly: Vec[]) =>
  poly.length < 3 ? "polygon(0 0, 0 0, 0 0)" : `polygon(${poly.map((p) => `${p.x.toFixed(2)}px ${p.y.toFixed(2)}px`).join(", ")})`;

/** Quanto da virada já aconteceu: 0 = folha plana, 1 = totalmente virada. */
export function turnProgress(p0: Vec, p: Vec, spineX: number): number {
  const r0 = p0.x - spineX;
  if (Math.abs(r0) < 1e-6) return 0;
  return Math.max(0, Math.min(1, (r0 - (p.x - spineX)) / (2 * r0)));
}
