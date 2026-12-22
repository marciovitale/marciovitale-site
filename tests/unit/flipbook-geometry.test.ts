import { describe, expect, it } from "vitest";
import { backMatrix, clipPolygon, constrainToSpine, foldLine, mirrorSpine, rectPolygon, reflect, turnProgress } from "@/components/art/flipbook-geometry";

const apply = (m: number[], q: { x: number; y: number }) => ({ x: m[0] * q.x + m[2] * q.y + m[4], y: m[1] * q.x + m[3] * q.y + m[5] });

describe("geometria do flipbook", () => {
  const spine = 400;
  const H = 450;
  const sheet = { x: 400, y: 0, w: 400, h: 450 };

  it("o ponto segurado vai exatamente para o cursor", () => {
    const p0 = { x: 650, y: 200 };
    const p = { x: 520, y: 260 };
    const fold = foldLine(p0, p)!;
    const r = reflect(p0, fold);
    expect(r.x).toBeCloseTo(p.x);
    expect(r.y).toBeCloseTo(p.y);
  });

  it("o verso desenhado na posição virada cai sobre a dobra (lado a lado com a frente)", () => {
    const p0 = { x: 780, y: 400 };
    const p = { x: 560, y: 300 };
    const fold = foldLine(p0, p)!;
    const m = backMatrix(fold, spine);
    for (const q of [p0, { x: 700, y: 430 }, { x: 790, y: 300 }]) {
      const viaBack = apply(m, mirrorSpine(q, spine));
      const expected = reflect(q, fold);
      expect(viaBack.x).toBeCloseTo(expected.x);
      expect(viaBack.y).toBeCloseTo(expected.y);
    }
  });

  it("a folha não descola da lombada", () => {
    const p0 = { x: 790, y: 440 };
    const c = constrainToSpine({ x: 100, y: -300 }, p0, spine, H);
    for (const s of [{ x: spine, y: 0 }, { x: spine, y: H }]) {
      expect(Math.hypot(c.x - s.x, c.y - s.y)).toBeLessThanOrEqual(Math.hypot(p0.x - s.x, p0.y - s.y) + 1e-6);
    }
  });

  it("dobra divide a página em duas partes que somam a área toda", () => {
    const fold = foldLine({ x: 780, y: 400 }, { x: 600, y: 350 })!;
    const area = (poly: { x: number; y: number }[]) => Math.abs(poly.reduce((acc, a, i) => { const b = poly[(i + 1) % poly.length]; return acc + a.x * b.y - b.x * a.y; }, 0)) / 2;
    const total = area(clipPolygon(rectPolygon(sheet), fold, 1)) + area(clipPolygon(rectPolygon(sheet), fold, -1));
    expect(total).toBeCloseTo(400 * 450);
  });

  it("progresso vai de 0 (plana) a 1 (virada)", () => {
    const p0 = { x: 700, y: 200 };
    expect(turnProgress(p0, p0, spine)).toBe(0);
    expect(turnProgress(p0, mirrorSpine(p0, spine), spine)).toBeCloseTo(1);
  });
});
