/**
 * Sinal: colunas de código na vertical, números largos fora de foco e linhas de varredura, em azul elétrico.
 * Desenho próprio, inspirado na animação que o autor enviou. As palavras são as do site e os códigos, os das coleções.
 */
const WORDS = ["MARCIO VITALE", "ARTE", "MUSICA", "PALAVRAS", "PENSAMENTO", "MV-GC", "MV-AA", "MV-PR", "MV-AL", "DESIGN", "POESIA", "GESTAO", "LETRAS", "CRIAR/CONECTAR/TRANSFORMAR"];

// Letras de 5×5 pontos: cada número é uma linha em binário.
const FONT: Record<string, number[]> = {
  A: [31, 17, 31, 17, 17], C: [31, 16, 16, 16, 31], D: [30, 17, 17, 17, 30], E: [31, 16, 30, 16, 31], F: [31, 16, 30, 16, 16],
  G: [31, 16, 23, 17, 31], I: [4, 4, 4, 4, 4], L: [16, 16, 16, 16, 31], M: [31, 21, 21, 17, 17], N: [17, 25, 21, 19, 17],
  O: [31, 17, 21, 17, 31], P: [31, 17, 31, 16, 16], R: [31, 17, 31, 18, 17], S: [31, 16, 31, 1, 31], T: [31, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 31], V: [17, 17, 17, 10, 4], "-": [0, 0, 14, 0, 0], "/": [1, 2, 4, 8, 16], "<": [2, 4, 8, 4, 2], ">": [8, 4, 2, 4, 8], " ": [0, 0, 0, 0, 0],
};

// Números largos, em traços sobre uma caixa de 10×5.
const DIGITS: [number, number][][] = [
  [[0, 0], [10, 0], [10, 5], [0, 5], [0, 0]],
  [[4, 0], [6, 0], [6, 5]],
  [[0, 0], [10, 0], [10, 2.5], [0, 2.5], [0, 5], [10, 5]],
  [[0, 0], [10, 0], [6, 2.5], [10, 2.5], [10, 5], [0, 5]],
  [[1, 0], [0, 3], [10, 3], [7, 3], [7, 0], [7, 5]],
  [[10, 0], [0, 0], [0, 2.5], [10, 2.5], [10, 5], [0, 5]],
  [[10, 0], [0, 0], [0, 5], [10, 5], [10, 2.5], [0, 2.5]],
  [[0, 0], [10, 0], [4, 5]],
];

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function sheet(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width); canvas.height = Math.ceil(height);
  const c = canvas.getContext("2d");
  if (c) draw(c);
  return canvas;
}

/** Coluna pronta: o texto deitado, lido de cima para baixo. */
function column(word: string, dot: number, color: string) {
  const text = `<${word}>`;
  return sheet(dot * 5, text.length * dot * 6, (c) => {
    c.fillStyle = color;
    [...text].forEach((char, n) => (FONT[char] ?? FONT[" "]).forEach((bits, row) => {
      for (let col = 0; col < 5; col++) if (bits & (16 >> col)) c.fillRect((4 - row) * dot, (n * 6 + col) * dot, dot * 0.84, dot * 0.84);
    }));
  });
}

function digit(points: [number, number][], scale: number) {
  return sheet(scale * 14, scale * 9, (c) => {
    c.strokeStyle = "#5b78ff"; c.lineWidth = scale; c.lineJoin = "round";
    c.beginPath();
    points.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"]((x + 2) * scale, (y + 2) * scale));
    c.stroke();
  });
}

export function createSignal() {
  const large = WORDS.map((w) => column(w, 4, "#3d59f5"));
  const small = WORDS.map((w) => column(w, 2, "#c3ceff"));
  const sharp = DIGITS.map((d) => digit(d, 20));
  // Reduzir e esticar de volta borra sem depender de `filter`, que o Safari antigo não tem.
  const soft = DIGITS.map((d) => digit(d, 1.6));

  return function draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, calm: number, mx: number, my: number, scroll: number) {
    const strength = 1 - 0.6 * calm;
    const phone = w < 768;
    const lines = [h * 0.2, h * 0.86].map((y) => y - my * 10);

    // Números largos nas duas linhas. Cada ciclo dura mais de quatro segundos: pulsa devagar, não pisca.
    for (let i = 0; i < (phone ? 3 : 6); i++) {
      const cycle = 5 + hash(i, 1) * 4, clock = t / cycle + hash(i, 2), turn = Math.floor(clock), phase = clock - turn;
      const top = i % 2 === 0;
      const span = Math.min(w * 0.42, 250) * (0.8 + hash(i, turn) * 0.5);
      const x = (top && !phone ? 0.42 + hash(i, turn + 9) * 0.45 : hash(i, turn + 9) * 0.85) * w + mx * -34 + phase * 26;
      const n = Math.floor(hash(i, turn + 5) * DIGITS.length);
      const glow = Math.sin(phase * Math.PI) ** 2;
      const focus = Math.max(0, Math.sin((phase - 0.35) * Math.PI * 2.2)) ** 3 * (phase > 0.35 && phase < 0.8 ? 1 : 0);
      const y = lines[top ? 0 : 1] - span * 0.32;
      ctx.globalAlpha = 0.42 * glow * strength;
      ctx.drawImage(soft[n], x - span * 0.1, y - span * 0.06, span * 1.2, span * 0.77);
      ctx.globalAlpha = 0.5 * focus * strength;
      ctx.drawImage(sharp[n], x, y, span, span * 0.643);
    }

    // Colunas de código: descem da linha letra a letra e depois se apagam.
    for (let i = 0; i < (phone ? 5 : 13); i++) {
      const tiny = i % 3 === 2;
      const cycle = 8 + hash(i, 3) * 7, clock = t / cycle + hash(i, 4), turn = Math.floor(clock), phase = clock - turn;
      const strip = (tiny ? small : large)[Math.floor(hash(i, turn + 7) * WORDS.length)];
      const letter = tiny ? 12 : 24, letters = strip.height / letter;
      const shown = Math.min(1, phase * 3.2);
      const height = Math.ceil(letters * shown) * letter;
      const x = Math.round((phone ? hash(i, turn + 3) : 0.3 + hash(i, turn + 3) * 0.68) * w + mx * (tiny ? -52 : -22));
      const y = Math.round(lines[i % 4 === 3 ? 1 : 0] + 8 - (scroll * (tiny ? 0.1 : 0.05)) % (h * 0.4));
      ctx.globalAlpha = Math.min(1, (1 - phase) * 3) * strength * (tiny ? 0.75 : 0.55) * (phone ? 0.55 : 1);
      ctx.drawImage(strip, 0, 0, strip.width, height, x, y, strip.width, height);
    }

    // Linhas de varredura com um marcador que corre.
    lines.forEach((y, i) => {
      const breath = 0.35 + 0.65 * Math.sin(t * 0.45 + i * 2) ** 2;
      const line = ctx.createLinearGradient(0, 0, w, 0);
      line.addColorStop(0, "rgb(80 110 255 / 0)"); line.addColorStop(0.5, "rgb(120 146 255 / 0.9)"); line.addColorStop(1, "rgb(80 110 255 / 0.15)");
      ctx.globalAlpha = breath * strength * 0.6;
      ctx.fillStyle = line;
      ctx.fillRect(0, y, w, 1.5);
      const run = ((t * (i ? -0.035 : 0.045) + i * 0.4) % 1 + 1) % 1, x = run * w;
      ctx.globalAlpha = strength * 0.9 * Math.sin(run * Math.PI);
      ctx.strokeStyle = "#e6ebff"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x - 7, y - 9); ctx.lineTo(x, y - 3); ctx.lineTo(x + 7, y - 9); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  };
}
