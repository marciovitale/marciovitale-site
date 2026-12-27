"use client";
import { useEffect, useRef } from "react";
import { createSignal } from "./signal";

/** Preferência "pausar animação", trocada pelo botão do rodapé. */
export const MOTION_KEY = "mv-fundo-pausado";
export const MOTION_EVENT = "mv-fundo";

const ANGLE = (33 * Math.PI) / 180;
const STEP = 15;
const FRAME_MS = 32;

export function isMotionPaused() {
  try { return localStorage.getItem(MOTION_KEY) === "1"; } catch { return false; }
}

/** Retícula de pontos em onda, na mesma diagonal dos feixes. Perto do cursor os pontos crescem. */
function drawDots(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, scroll: number, px: number, py: number, calm: number) {
  const cos = Math.cos(ANGLE), sin = Math.sin(ANGLE);
  const reach = (w * cos + h * sin) / 2 + STEP;
  const along = (w * sin + h * cos) / 2 + STEP;
  const shift = (scroll * 0.12) % STEP;
  // Três caminhos por intensidade: três preenchimentos por quadro em vez de milhares.
  const paths = [new Path2D(), new Path2D(), new Path2D()];
  for (let u = -reach; u < reach; u += STEP) {
    // Mais denso nas laterais, quase nada no centro, onde fica o texto.
    const edge = Math.min(1, Math.abs(u) / (reach * 0.7));
    // À esquerda ficam os títulos: pontos mais fracos, para não parecerem pontuação.
    const base = edge * edge * (1 - 0.45 * calm) * (u < 0 || w < 768 ? 0.45 : 1);
    for (let v = -along; v < along; v += STEP) {
      const lift = Math.sin(u * 0.011 + t * 0.55) * 9 + Math.sin(v * 0.009 - t * 0.4) * 9;
      const x = w / 2 + u * cos - (v - shift) * sin + lift * 0.5;
      const y = h / 2 + u * sin + (v - shift) * cos + lift;
      if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
      const wave = 0.5 + 0.5 * Math.sin(u * 0.02 + v * 0.013 + t * 0.8);
      const d2 = (x - px) ** 2 + (y - py) ** 2;
      const near = d2 < 48400 ? (1 - d2 / 48400) ** 2 : 0;
      const power = base * (0.28 + 0.8 * wave) + near * 0.75;
      if (power < 0.1) continue;
      const r = 0.7 + Math.min(power, 1.2) * 1.5;
      paths[power > 0.65 ? 2 : power > 0.32 ? 1 : 0].rect(x - r / 2, y - r / 2, r, r);
    }
  }
  ["rgb(150 170 255 / 0.4)", "rgb(226 196 128 / 0.6)", "rgb(255 233 178 / 0.9)"].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fill(paths[i]);
  });
}

/**
 * Fundo vivo do site: feixes diagonais, sinal de códigos e números, retícula em onda e parallax. O cursor e a rolagem movem cada camada
 * numa profundidade; elementos com a classe `depth` (data-depth, data-rise) entram no mesmo movimento.
 * Só CSS e canvas 2D, para funcionar também sem aceleração gráfica.
 */
export function Ambient() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current!, cv = canvas.current!;
    const ctx = cv.getContext("2d");
    const drawSignal = createSignal();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const layers = document.getElementsByClassName("depth") as HTMLCollectionOf<HTMLElement>;
    const hero = document.getElementsByClassName("persona-lit");
    const cursor = { x: -999, y: -999, tx: 0, ty: 0, mx: 0, my: 0 };
    let w = 0, h = 0, raf = 0, last = 0, clock = 6, still = false;
    let lit: HTMLElement | null = null;

    const calmness = () => (hero.length ? Math.min(1, scrollY / Math.max(1, h * 0.8)) : 1);
    function paint() {
      if (!ctx) return;
      const calm = calmness();
      ctx.clearRect(0, 0, w, h);
      drawSignal(ctx, w, h, clock, calm, cursor.mx, cursor.my, scrollY);
      drawDots(ctx, w, h, clock, scrollY, cursor.x, cursor.y, calm);
    }

    function place() {
      const calm = calmness();
      el.style.setProperty("--mx", cursor.mx.toFixed(4));
      el.style.setProperty("--my", cursor.my.toFixed(4));
      el.style.setProperty("--calm", calm.toFixed(4));
      for (const layer of layers) {
        const depth = Number(layer.dataset.depth ?? 0), rise = Number(layer.dataset.rise ?? 0);
        const y = Math.min(scrollY, h) * rise;
        layer.style.translate = `${(cursor.mx * depth).toFixed(2)}px ${(cursor.my * depth * 0.6 + y).toFixed(2)}px`;
      }
    }

    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(now - last, 100);
      if (dt < FRAME_MS / 2) return;
      last = now;
      cursor.mx += (cursor.tx - cursor.mx) * 0.08;
      cursor.my += (cursor.ty - cursor.my) * 0.08;
      place();
      clock += dt / 1000;
      // A galeria 3D cobre a tela e precisa do processador: a retícula espera.
      if (!document.querySelector(".gs-canvas")) paint();
    }

    function resize() {
      w = innerWidth; h = innerHeight;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio);
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint();
    }

    function start() {
      cancelAnimationFrame(raf);
      still = reduce.matches || isMotionPaused();
      document.documentElement.toggleAttribute("data-still", still);
      if (still) {
        cursor.mx = cursor.my = 0; cursor.x = cursor.y = -999;
        for (const layer of layers) layer.style.translate = "";
        el.style.setProperty("--mx", "0"); el.style.setProperty("--my", "0");
        el.style.setProperty("--calm", hero.length ? "0" : "1");
        paint();
      } else raf = requestAnimationFrame(tick);
    }

    function onMove(e: PointerEvent) {
      if (still || e.pointerType === "touch") return;
      cursor.x = e.clientX; cursor.y = e.clientY;
      cursor.tx = (e.clientX / w) * 2 - 1; cursor.ty = (e.clientY / h) * 2 - 1;
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".tilt, .bg-surface, .glass") ?? null;
      if (lit && lit !== card) for (const k of ["--px", "--py", "--rx", "--ry"]) lit.style.removeProperty(k);
      lit = card;
      if (!card) return;
      const box = card.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
      card.style.setProperty("--px", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--py", `${(y * 100).toFixed(1)}%`);
      card.style.setProperty("--rx", `${((0.5 - y) * 9).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
    }
    function onLeave() { cursor.tx = cursor.ty = 0; cursor.x = cursor.y = -999; }

    resize();
    start();
    addEventListener("resize", resize);
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    addEventListener(MOTION_EVENT, start);
    reduce.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      removeEventListener(MOTION_EVENT, start);
      reduce.removeEventListener("change", start);
    };
  }, []);

  return (
    <div ref={root} className="ambient" aria-hidden>
      <div className="beams beams-left"><i className="beam-panel" /><i className="beam-gold" /><i className="beam-edge" /></div>
      <div className="beams beams-right"><i className="beam-edge" /><i className="beam-gold" /><i className="beam-panel" /></div>
      <canvas ref={canvas} />
    </div>
  );
}
