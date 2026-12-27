import { describe, expect, it } from "vitest";
import { Playlist, WORK_SEC, TRACK_SEC, phase, shuffleWorks } from "@/components/visita/led-show";
import { ROOM, START_Z, ambienceFor, layoutFloor, ledDistance, nearestPiece, pushOut, route, viewNodes } from "@/components/visita/scene/layout";
import type { LedWork, WallItem } from "@/modules/visita/types";

const art = (i: number, totem = false): WallItem => ({ kind: "art", side: "L", d: 0, w: 420, h: 300, title: `Obra ${i}`, caption: "", href: null, img: null, totem });
const led: WallItem = { kind: "led", side: "R", d: 0, title: "Painel de LED", collections: [], initial: "todas" };
const holo: WallItem = { kind: "holo", side: "L", d: 0, title: "Holograma central", works: [] };
const room = (n: number, totems = 0) => layoutFloor([...Array.from({ length: n }, (_, i) => art(i)), ...Array.from({ length: totems }, (_, i) => art(100 + i, true)), holo, led]);

/** O trecho a-b encosta no obstáculo (sem folga)? Amostragem simples, independente do código testado. */
const hits = (a: number[], b: number[], w: { x: number; z: number; w: number; t: number }) =>
  Array.from({ length: 401 }, (_, i) => i / 400).some((k) => Math.abs(a[0] + (b[0] - a[0]) * k - w.x) < w.w / 2 && Math.abs(a[1] + (b[1] - a[1]) * k - w.z) < w.t / 2);

describe("sala das obras (croqui)", () => {
  it("12 obras: quatro em cada parede longa e uma em cada face das duas paredes soltas", () => {
    const arts = room(12).placed.filter((p) => p.it.kind === "art");
    expect(arts.filter((p) => p.nx === 1)).toHaveLength(4);
    expect(arts.filter((p) => p.nx === -1)).toHaveLength(4);
    expect(arts.filter((p) => p.free && p.nz === 1)).toHaveLength(2);
    expect(arts.filter((p) => p.free && p.nz === -1)).toHaveLength(2);
    expect(new Set(arts.map((p) => `${p.x}:${p.z}`)).size).toBe(12);
  });

  it("quem sai do elevador vê o painel inteiro, sem parede solta na frente", () => {
    const { placed, plan } = room(12);
    const panel = placed.find((p) => p.it.kind === "led")!;
    for (const side of [-1, 1]) for (const w of plan.walls) expect(hits([0, START_Z], [(side * ROOM.ledW) / 2, panel.z], w)).toBe(false);
  });

  it("nenhum caminho entre paradas atravessa parede solta ou holograma", () => {
    for (const [n, t] of [[12, 0], [13, 3], [14, 6], [5, 0]]) {
      const { placed, plan } = room(n, t);
      for (const aspect of [0.46, 1.8]) {
        const nodes = viewNodes(placed, ambienceFor("destaques"), plan, aspect);
        for (const a of nodes)
          for (const b of nodes) {
            const path = route([a.x, a.z], [b.x, b.z], plan);
            for (let i = 1; i < path.length; i++) for (const w of plan.blocks) expect(hits(path[i - 1], path[i], w), `${a.id} → ${b.id}`).toBe(false);
          }
      }
    }
  });

  it("clicar atrás de uma parede solta escolhe a obra daquela face", () => {
    const { placed, plan } = room(12);
    const w = plan.walls[0];
    expect(nearestPiece(w.x, w.z + 1, placed, plan)!.p.nz).toBe(1);
    expect(nearestPiece(w.x, w.z - 1, placed, plan)!.p.nz).toBe(-1);
    const [, z] = pushOut(w.x, w.z - 0.2, plan);
    expect(z).toBeLessThan(w.z - w.t / 2 - 0.4);
  });

  it("no celular em pé o visitante recua, sem entrar na parede solta", () => {
    const { plan } = room(12);
    expect(ledDistance(plan, 0.46)).toBeGreaterThan(ledDistance(plan, 1.8));
    expect(plan.end + ledDistance(plan, 0.46)).toBeLessThan(Math.min(...plan.walls.map((w) => w.z)));
  });

  it("andar sem painel continua corredor", () => {
    expect(layoutFloor([art(1)]).plan.room).toBe(false);
  });
});

describe("programação do painel", () => {
  const works: LedWork[] = [...Array.from({ length: 30 }, (_, i) => ({ title: `G${i}`, collection: "Grande", year: null, url: `g${i}` })), ...[0, 1].map((i) => ({ title: `P${i}`, collection: "Pequena", year: null, url: `p${i}` }))];

  it("passa por todas as obras antes de repetir, e as coleções pequenas aparecem logo", () => {
    const order = shuffleWorks(works);
    expect(new Set(order.map((w) => w.url)).size).toBe(works.length);
    expect(order.slice(0, 4).filter((w) => w.collection === "Pequena")).toHaveLength(2);
  });

  it("não repete a mesma obra em seguida ao recomeçar", () => {
    for (let k = 0; k < 50; k++) {
      const list = new Playlist(works.slice(0, 3));
      for (let i = 1; i < 12; i++) expect(list.at(i)!.url).not.toBe(list.at(i - 1)!.url);
    }
    expect(new Playlist([]).at(0)).toBeNull();
  });

  it("as trocas de obra caem no compasso da trilha", () => {
    expect(TRACK_SEC % WORK_SEC).toBe(0);
    expect(phase(0)).toMatchObject({ index: 0, enter: 0, wild: 0 });
    expect(phase(4)).toMatchObject({ index: 0, enter: 1, wild: 0 });
    expect(phase(7.9).wild).toBe(1);
    expect(phase(8).index).toBe(1);
  });
});
