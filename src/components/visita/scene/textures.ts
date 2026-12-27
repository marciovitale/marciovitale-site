import * as THREE from "three";

/** Texturas carregadas uma vez por URL. Falha (CORS, 404) vira null e a moldura fica lisa. */
const cache = new Map<string, Promise<THREE.Texture | null>>();

export function loadTexture(url: string): Promise<THREE.Texture | null> {
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = 4;
          resolve(t);
        },
        undefined,
        () => resolve(null),
      );
    });
    cache.set(url, p);
  }
  return p;
}

type TextOpts = { title: string; sub?: string; bg: string; fg: string; w: number; h: number; align?: "left" | "center"; size?: number };

export function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Placa/cartão com texto desenhado em canvas (sem fontes externas). */
export function textTexture({ title, sub, bg, fg, w, h, align = "left", size = 1 }: TextOpts): THREE.CanvasTexture {
  const scale = 512 / Math.max(w, h);
  const cw = Math.round(w * scale * 2);
  const ch = Math.round(h * scale * 2);
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cw, ch);
  const pad = cw * 0.08;
  const x = align === "center" ? cw / 2 : pad;
  ctx.textAlign = align;
  ctx.fillStyle = fg;
  const ts = Math.round(ch * 0.16 * size);
  ctx.font = `600 ${ts}px Georgia, "Times New Roman", serif`;
  const tl = wrap(ctx, title, cw - pad * 2).slice(0, 3);
  let y = sub ? ch * 0.38 - (tl.length - 1) * ts * 0.55 : ch / 2 - (tl.length - 1) * ts * 0.55 + ts * 0.35;
  for (const l of tl) {
    ctx.fillText(l, x, y);
    y += ts * 1.1;
  }
  if (sub) {
    const ss = Math.round(ts * 0.45);
    ctx.font = `400 ${ss}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.globalAlpha = 0.85;
    for (const l of wrap(ctx, sub, cw - pad * 2).slice(0, 3)) {
      y += ss * 0.3;
      ctx.fillText(l, x, y);
      y += ss * 1.2;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Mancha de luz radial (luminária sobre a obra), usada com blending aditivo. */
let pool: THREE.CanvasTexture | null = null;
export function lightPoolTexture(): THREE.CanvasTexture {
  if (pool) return pool;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 70, 8, 128, 120, 128);
  g.addColorStop(0, "rgba(255,244,220,0.9)");
  g.addColorStop(0.45, "rgba(255,236,200,0.35)");
  g.addColorStop(1, "rgba(255,230,190,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  pool = new THREE.CanvasTexture(c);
  return pool;
}

/** Seta do chão, estilo Street View. */
let arrow: THREE.CanvasTexture | null = null;
export function arrowTexture(): THREE.CanvasTexture {
  if (arrow) return arrow;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.translate(128, 128);
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.lineTo(88, 24);
  ctx.lineTo(40, 24);
  ctx.lineTo(40, 96);
  ctx.lineTo(-40, 96);
  ctx.lineTo(-40, 24);
  ctx.lineTo(-88, 24);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(45,44,71,0.9)";
  ctx.stroke();
  arrow = new THREE.CanvasTexture(c);
  arrow.colorSpace = THREE.SRGBColorSpace;
  return arrow;
}

let fringe: THREE.CanvasTexture | null = null;
/** Franja de tapete: fios claros irregulares sobre fundo transparente. */
export function fringeTexture(): THREE.Texture {
  if (fringe) return fringe;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = "#d9cbb0";
  ctx.lineWidth = 4;
  for (let x = 4; x < c.width; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + Math.sin(x * 1.7) * 4, 10 + Math.sin(x * 0.9) * 8);
    ctx.stroke();
  }
  fringe = new THREE.CanvasTexture(c);
  fringe.colorSpace = THREE.SRGBColorSpace;
  fringe.anisotropy = 8;
  return fringe;
}
