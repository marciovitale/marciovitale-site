/**
 * Tapetes persas da sala das obras (/visita): cinco estampas originais, desenhadas por código.
 * Medalhão, cantos, campo florido e barra seguem a tradição da tapeçaria persa; nenhuma imagem de referência é usada.
 *
 * Uso: pnpm tsx scripts/render-rugs.ts [pasta]   (padrão: public/media/galeria/tapetes)
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

// O sharp vem com o Next; não é dependência direta do site.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const W = 720;
const TAU = Math.PI * 2;
const n1 = (v: number) => v.toFixed(1);
let seed = 7;
const rand = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
};

type Palette = { field: string; deep: string; border: string; light: string; warm: string; accent: string; soft: string };
type Design = { file: string; h: number; p: Palette; draw: (h: number, p: Palette) => string };

/* ------------------------------------------------------------------ motivos */
const at = (x: number, y: number, body: string, rot = 0, s = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)}) scale(${s.toFixed(3)})">${body}</g>`;
/** Pétala com ponta, do centro para cima. */
const petal = (r: number, w: number, fill: string, stroke: string) =>
  `<path d="M0 0C${n1(-w)} ${n1(-r * 0.35)} ${n1(-w)} ${n1(-r * 0.78)} 0 ${n1(-r)}C${n1(w)} ${n1(-r * 0.78)} ${n1(w)} ${n1(-r * 0.35)} 0 0Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
const ring = (k: number, body: string, off = 0) => Array.from({ length: k }, (_, i) => `<g transform="rotate(${n1((360 * i) / k + off)})">${body}</g>`).join("");
/** Roseta em camadas. */
const rosette = (r: number, k: number, cols: string[], line: string) =>
  cols.map((c, i) => {
    const q = r * (1 - i / (cols.length + 0.4));
    return ring(k, petal(q, (q * Math.PI) / k, c, line), i % 2 ? 180 / k : 0);
  }).join("") + `<circle r="${n1(r * 0.13)}" fill="${cols[0]}" stroke="${line}" stroke-width="1.5"/>`;
/** Palmeta: leque de pétalas sobre um cálice. */
const palmette = (r: number, a: string, b: string, line: string) =>
  [-62, 62, -36, 36, -14, 14, 0].map((d, i) => `<g transform="rotate(${d})">${petal(r * (0.72 + 0.045 * i), r * 0.2, i % 2 ? b : a, line)}</g>`).join("") +
  `<path d="M${n1(-r * 0.34)} 0Q0 ${n1(r * 0.42)} ${n1(r * 0.34)} 0Q0 ${n1(-r * 0.3)} ${n1(-r * 0.34)} 0Z" fill="${b}" stroke="${line}" stroke-width="1.6"/>`;
const leaf = (r: number, c: string, line: string) => petal(r, r * 0.26, c, line) + `<path d="M0 0V${n1(-r * 0.8)}" stroke="${line}" stroke-width="1"/>`;

/** Contorno lobado e pontudo: elipse com ondas que crescem nas pontas. */
function lobed(rx: number, ry: number, lobes: number, depth: number, fill: string, stroke: string, sw = 3) {
  let d = "";
  for (let i = 0; i <= 360; i++) {
    const t = (TAU * i) / 360;
    const k = 1 - depth * Math.abs(Math.sin((lobes * t) / 2)) ** 0.7 + 0.16 * Math.abs(Math.sin(t)) ** 26;
    d += `${i ? "L" : "M"}${n1(rx * k * Math.cos(t))} ${n1(ry * k * Math.sin(t))}`;
  }
  return `<path d="${d}Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}
/** Ramo sinuoso com folhas e flores, por pontos. */
function vine(pts: [number, number][], p: Palette, flower: (i: number) => string) {
  let d = `M${pts[0].map(n1).join(" ")}`;
  let extra = "";
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const s = i % 2 ? 1 : -1;
    const [mx, my] = [(ax + bx) / 2 - (by - ay) * 0.42 * s, (ay + by) / 2 + (bx - ax) * 0.42 * s];
    d += `Q${n1(mx)} ${n1(my)} ${n1(bx)} ${n1(by)}`;
    const a = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI + 90;
    const [qx, qy] = [(ax + 2 * mx + bx) / 4, (ay + 2 * my + by) / 4];
    extra += at(qx, qy, leaf(24, p.soft, p.deep), a - 58) + at(qx, qy, leaf(20, p.warm, p.deep), a + 58) + at(bx, by, flower(i));
  }
  return `<path d="${d}" fill="none" stroke="${p.warm}" stroke-width="3"/>${extra}`;
}
const mirror4 = (h: number, body: string) =>
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => `<g transform="translate(${W / 2} ${h / 2}) scale(${a} ${b})">${body}</g>`).join("");

/** Barra: filetes, dentes e flores alternadas; os cantos sempre recebem uma roseta. */
function border(h: number, p: Palette, big: (i: number) => string, small: string, bw = 74) {
  let s = `<rect width="${W}" height="${h}" fill="${p.deep}"/><rect x="7" y="7" width="${W - 14}" height="${h - 14}" fill="${p.warm}"/>`;
  s += `<rect x="13" y="13" width="${W - 26}" height="${h - 26}" fill="${p.field}"/><rect x="22" y="22" width="${W - 44}" height="${h - 44}" fill="${p.border}" stroke="${p.light}" stroke-width="2"/>`;
  const c = 22 + bw / 2;
  const side = (len: number, place: (t: number) => [number, number, number]) => {
    const k = Math.round(len / 62 / 2) * 2;
    for (let i = 0; i <= k; i++) {
      const [x, y, r] = place((len * i) / k);
      if (i === 0 || i === k) continue;
      s += at(x, y, i % 2 ? big(i) : small, r);
    }
    for (let i = 0; i < k; i++) {
      const [x, y, r] = place((len * (i + 0.5)) / k);
      s += at(x, y, `<path d="M-15 0Q0 ${i % 2 ? -26 : 26} 15 0" fill="none" stroke="${p.soft}" stroke-width="2.4"/><circle cy="${i % 2 ? 17 : -17}" r="4" fill="${p.accent}"/>`, r);
    }
  };
  side(W - 2 * c, (t) => [c + t, c, 0]);
  side(W - 2 * c, (t) => [c + t, h - c, 180]);
  side(h - 2 * c, (t) => [c, c + t, -90]);
  side(h - 2 * c, (t) => [W - c, c + t, 90]);
  for (const x of [c, W - c]) for (const y of [c, h - c]) s += at(x, y, rosette(31, 8, [p.light, p.accent, p.warm], p.deep));
  const i = 22 + bw;
  s += `<rect x="${i}" y="${i}" width="${W - 2 * i}" height="${h - 2 * i}" fill="${p.warm}" stroke="${p.light}" stroke-width="2"/>`;
  for (let x = i + 10; x < W - i; x += 14) for (const y of [i + 8, h - i - 8]) s += `<path d="M${x - 5} ${y}l5 -5l5 5l-5 5z" fill="${p.deep}"/>`;
  for (let y = i + 10; y < h - i; y += 14) for (const x of [i + 8, W - i - 8]) s += `<path d="M${x - 5} ${y}l5 -5l5 5l-5 5z" fill="${p.deep}"/>`;
  return s;
}
const INNER = 22 + 74 + 16;
/** Campo recortado dentro da barra. */
const field = (h: number, p: Palette, body: string) =>
  `<clipPath id="f"><rect x="${INNER}" y="${INNER}" width="${W - 2 * INNER}" height="${h - 2 * INNER}"/></clipPath><g clip-path="url(#f)"><rect width="${W}" height="${h}" fill="${p.field}"/>${body}</g><rect x="${INNER}" y="${INNER}" width="${W - 2 * INNER}" height="${h - 2 * INNER}" fill="none" stroke="${p.deep}" stroke-width="3"/>`;

/* ----------------------------------------------------------------- desenhos */
/** Medalhão lobado com pendentes, cantos e ramos floridos. */
function medallion(h: number, p: Palette, o: { lobes: number; petals: number; rx: number; ry: number }) {
  const flower = (i: number) => (i % 2 ? rosette(25, 7, [p.light, p.accent, p.warm], p.deep) : rosette(19, 5, [p.warm, p.light], p.deep));
  const hw = W / 2 - INNER;
  const hh = h / 2 - INNER;
  const quad = vine([[40, hh - 30], [hw * 0.55, hh * 0.78], [hw * 0.88, hh * 0.52], [hw * 0.72, hh * 0.24], [hw * 0.93, 14]], p, flower) + vine([[hw * 0.55, hh * 0.78], [hw * 0.30, hh * 0.66], [18, hh * 0.80]], p, flower);
  let dots = "";
  for (let i = 0; i < 70; i++) dots += at(rand() * hw, rand() * hh, `<circle r="2.6" fill="${rand() > 0.5 ? p.soft : p.warm}"/>`);
  const corner = at(hw, hh, lobed(150, 172, o.lobes, 0.13, p.light, p.warm, 5) + lobed(126, 146, o.lobes, 0.13, p.border, p.deep) + ring(8, at(0, -88, palmette(30, p.light, p.accent, p.deep))) + rosette(52, 8, [p.accent, p.light, p.warm], p.deep));
  const { rx, ry } = o;
  const heart =
    at(0, -ry * 1.24, palmette(46, p.light, p.accent, p.deep)) + at(0, ry * 1.24, palmette(46, p.light, p.accent, p.deep), 180) +
    lobed(rx, ry, o.lobes, 0.12, p.light, p.warm, 7) +
    Array.from({ length: o.lobes }, (_, i) => {
      const t = (TAU * (i + 0.5)) / o.lobes;
      return at(rx * 0.76 * Math.cos(t), ry * 0.76 * Math.sin(t), leaf(26, p.accent, p.deep) + at(0, 4, `<circle r="6" fill="${p.warm}"/>`), (t * 180) / Math.PI + 90);
    }).join("") +
    lobed(rx * 0.68, ry * 0.68, o.lobes, 0.14, p.border, p.warm, 5) +
    Array.from({ length: o.lobes }, (_, i) => {
      const t = (TAU * i) / o.lobes;
      return at(rx * 0.47 * Math.cos(t), ry * 0.47 * Math.sin(t), palmette(27, p.soft, p.accent, p.deep), (t * 180) / Math.PI + 90);
    }).join("") +
    rosette(Math.min(rx, ry) * 0.5, o.petals, [p.accent, p.light, p.warm, p.field], p.deep);
  return border(h, p, (i) => (i % 4 === 1 ? palmette(27, p.light, p.accent, p.deep) : rosette(25, 8, [p.accent, p.warm, p.light], p.deep)), rosette(16, 6, [p.warm, p.light], p.deep)) +
    field(h, p, mirror4(h, dots + quad + corner) + at(W / 2, h / 2, heart));
}

/** Geométrico de aldeia: tudo em degraus, como um tapete de nó grosso. */
function geometric(h: number, p: Palette) {
  const c = 7;
  const nx = Math.floor((W - 2 * INNER) / 2 / c);
  const ny = Math.floor((h - 2 * INNER) / 2 / c);
  let cells = "";
  const put = (x: number, y: number, f: string) => {
    for (const a of x ? [-1, 1] : [1]) for (const b of y ? [-1, 1] : [1]) cells += `<rect x="${n1(W / 2 + a * x * c - c / 2)}" y="${n1(h / 2 + b * y * c - c / 2)}" width="${c + 0.4}" height="${c + 0.4}" fill="${f}"/>`;
  };
  for (let y = 0; y <= ny; y++)
    for (let x = 0; x <= nx; x++) {
      const d = Math.floor(x / 3) * 3 + Math.floor(y / 3) * 2.1; // losango em degraus
      const e = Math.floor((nx - x) / 3) * 3 + Math.floor((ny - y) / 3) * 2.4; // cantos
      let f = p.field;
      if (d < 7) f = Math.max(x, y) < 3 ? p.light : (x + y) % 4 < 2 ? p.accent : p.border;
      else if (d < 9) f = p.light;
      else if (d < 17) f = Math.min(x, y) < 2 ? p.accent : (x % 6 < 3) !== (y % 6 < 3) ? p.warm : p.soft;
      else if (d < 19) f = p.deep;
      else if (d < 27) f = (x * 2 + y) % 9 < 2 ? p.light : p.border;
      else if (d < 29) f = p.warm;
      else if (e < 11) f = (x + y) % 5 < 2 ? p.accent : p.border;
      else if (e < 13) f = p.light;
      else if (e < 21) f = (x - y + 90) % 8 < 3 ? p.warm : p.soft;
      else if (e < 23) f = p.deep;
      else {
        // ganchos e estrelas soltas no campo
        const [u, v] = [((x + 5) % 11) - 5, ((y + 6) % 13) - 6];
        const m = Math.abs(u) + Math.abs(v);
        if (m < 2) f = p.light;
        else if (m === 3 && (u === 0 || v === 0 || Math.abs(u) === Math.abs(v) + 1)) f = p.accent;
        else if (Math.abs(u) === 3 && Math.abs(v) < 3) f = p.border;
      }
      if (f !== p.field) put(x, y, f);
    }
  const diamond = (a: string, b: string) => `<path d="M0 -27L20 0L0 27L-20 0Z" fill="${a}" stroke="${p.light}" stroke-width="3"/><path d="M0 -13L10 0L0 13L-10 0Z" fill="${b}"/>`;
  return border(h, p, (i) => diamond(i % 4 === 1 ? p.accent : p.warm, i % 4 === 1 ? p.warm : p.field), `<path d="M-11 -11H11V11H-11Z" fill="${p.field}" stroke="${p.light}" stroke-width="2.4"/><circle r="4" fill="${p.light}"/>`) + field(h, p, cells);
}

/** Estrela de laços: polígonos girados em anéis e rosetas entre as pontas. */
function star(h: number, p: Palette) {
  const poly = (k: number, r: number, inner: number, fill: string, off = 0) =>
    `<path d="${Array.from({ length: k * 2 }, (_, i) => {
      const q = i % 2 ? r * inner : r;
      const t = (TAU * i) / (k * 2) + off;
      return `${i ? "L" : "M"}${n1(q * Math.sin(t))} ${n1(-q * Math.cos(t))}`;
    }).join("")}Z" fill="${fill}" stroke="${p.light}" stroke-width="3"/>`;
  let bg = "";
  for (let y = 0, j = 0; y <= h; y += 58, j++) for (let x = (j % 2) * 29; x <= W; x += 58) bg += at(x, y, poly(6, 21, 0.55, (j + Math.round(x / 58)) % 3 ? p.border : p.accent) + `<circle r="5" fill="${p.warm}"/>`);
  const R = W / 2 - INNER - 8;
  const heart =
    poly(10, R * 1.02, 0.8, p.deep) + ring(10, at(0, -R * 0.83, palmette(32, p.accent, p.warm, p.deep))) +
    poly(10, R * 0.74, 0.82, p.accent, TAU / 20) + ring(20, at(0, -R * 0.57, leaf(28, p.border, p.deep))) +
    poly(10, R * 0.50, 0.84, p.border) + ring(10, at(0, -R * 0.37, rosette(17, 6, [p.warm, p.light], p.deep)), 18) +
    rosette(R * 0.27, 10, [p.light, p.accent, p.border, p.warm], p.deep);
  const corner = mirror4(h, at(W / 2 - INNER, h / 2 - INNER, poly(10, 118, 0.8, p.deep) + poly(10, 92, 0.82, p.accent, TAU / 20) + rosette(66, 10, [p.light, p.border, p.warm], p.deep)));
  return border(h, p, (i) => poly(8, 27, 0.62, i % 4 === 1 ? p.accent : p.field) + `<circle r="7" fill="${p.warm}"/>`, rosette(17, 6, [p.warm, p.light], p.deep)) + field(h, p, bg + corner + at(W / 2, h / 2, heart));
}

/** Jardim de lótus: três flores abertas no eixo e fileiras de botões. */
function lotus(h: number, p: Palette) {
  const bloom = (r: number) =>
    [1, 0.8, 0.6, 0.4].map((k, i) => ring(16 - i * 2, petal(r * k, r * k * 0.21, [p.border, p.accent, p.soft, p.light][i], p.deep) + `<path d="M0 ${n1(-r * k * 0.55)}V${n1(-r * k * 0.9)}" stroke="${p.deep}" stroke-width="1.6"/>`, i * 9)).join("") + `<circle r="${n1(r * 0.17)}" fill="${p.deep}" stroke="${p.warm}" stroke-width="4"/>` + rosette(r * 0.14, 8, [p.warm, p.light], p.deep);
  let bg = "";
  for (let y = INNER, j = 0; y < h - INNER + 40; y += 46, j++) for (let x = INNER + (j % 2) * 26; x < W - INNER + 30; x += 52) bg += at(x, y, palmette(22, j % 3 ? p.border : p.accent, p.deep, p.deep), y < h / 2 ? 0 : 180);
  return border(h, p, () => palmette(28, p.soft, p.accent, p.deep), rosette(17, 8, [p.accent, p.light], p.deep)) +
    field(h, p, bg + at(W / 2, h * 0.245, bloom(142)) + at(W / 2, h * 0.755, bloom(142)) + at(W / 2, h / 2, bloom(214)));
}

const RUBY: Palette = { field: "#8d1420", deep: "#1a1420", border: "#1c2440", light: "#ead9b4", warm: "#b98545", accent: "#a92a30", soft: "#6d7563" };
const LAGOON: Palette = { field: "#0f3566", deep: "#08162f", border: "#0a2348", light: "#4fd0cf", warm: "#a8774f", accent: "#1787a0", soft: "#2f9d9c" };
const VILLAGE: Palette = { field: "#a01722", deep: "#17121c", border: "#1d1a33", light: "#f0e2c2", warm: "#d9822f", accent: "#2b8a80", soft: "#c9a56a" };
const NIGHT: Palette = { field: "#14348c", deep: "#0a1238", border: "#1b2f86", light: "#7fdcea", warm: "#c98a3c", accent: "#1f9bc4", soft: "#3f7fd0" };
const INDIGO: Palette = { field: "#0a1550", deep: "#060a26", border: "#1a3fb4", light: "#bfeaff", warm: "#7fb6e8", accent: "#2b78e0", soft: "#55b4f2" };

const DESIGNS: Design[] = [
  { file: "rubi", h: 1280, p: RUBY, draw: (h, p) => medallion(h, p, { lobes: 12, petals: 10, rx: 176, ry: 262 }) },
  { file: "lagoa", h: 1300, p: LAGOON, draw: (h, p) => medallion(h, p, { lobes: 16, petals: 12, rx: 196, ry: 330 }) },
  { file: "aldeia", h: 1066, p: VILLAGE, draw: geometric },
  { file: "estrela", h: 960, p: NIGHT, draw: star },
  { file: "lotus", h: 1080, p: INDIGO, draw: lotus },
];

async function main() {
  const dir = process.argv[2] ?? "public/media/galeria/tapetes";
  mkdirSync(dir, { recursive: true });
  for (const d of DESIGNS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${d.h}">${d.draw(d.h, d.p)}</svg>`;
    const { data, info } = await sharp(Buffer.from(svg)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    // Lã: nós em trama de 3 px, variação de fio e faixas de tingimento (abrash).
    for (let y = 0; y < info.height; y++) {
      const dye = 1 + 0.05 * Math.sin(y * 0.021 + 1.3) + 0.03 * Math.sin(y * 0.083);
      for (let x = 0; x < info.width; x++) {
        const knot = (x % 3 === 2 ? 0.9 : 1) * (y % 3 === 2 ? 0.88 : 1.02);
        const k = dye * knot * (0.93 + 0.14 * rand());
        const o = (y * info.width + x) * info.channels;
        for (let c = 0; c < 3; c++) data[o + c] = Math.min(255, data[o + c] * k);
      }
    }
    await sharp(data, { raw: info }).jpeg({ quality: 80 }).toFile(join(dir, `${d.file}.jpg`));
  }
}
void main();
