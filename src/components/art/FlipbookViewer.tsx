"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  backMatrix,
  clipPolygon,
  constrainToSpine,
  foldLine,
  mirrorSpine,
  polygonCss,
  rectPolygon,
  reflect,
  turnProgress,
  type Rect,
  type Vec,
} from "./flipbook-geometry";

/**
 * Página com imagem (`url`), página de texto (`text`; título e corpo vazios = página em branco) ou página
 * diagramada (`node`, desenhada no tamanho lógico `pageSize` do leitor e ampliada para caber).
 */
export type FlipPage = { url: string | null; alt: string; caption?: string | null; text?: { title: string; body: string }; node?: React.ReactNode };
type PageSize = { w: number; h: number };

type FaceContent = FlipPage | "blank" | null;

/** Uma virada em andamento: qual folha se move, o que há no verso, embaixo e na página oposta. */
type Flip = {
  sheet: Rect;
  backRect: Rect;
  oppositeRect: Rect | null;
  front: FlipPage;
  back: FaceContent;
  under: FaceContent;
  opposite: FaceContent;
  spineX: number;
  /** "turned": a mudança de página acontece quando a folha termina de virar. "flat": quando volta a ficar plana. */
  commitAt: "turned" | "flat";
  delta: number;
};

type Motion =
  | { kind: "idle" }
  | { kind: "drag" }
  | { kind: "spring"; target: Vec; turned: boolean; startedAt: number }
  | { kind: "tween"; from: Vec; to: Vec; lift: number; startedAt: number; duration: number; turned: boolean };

const SPRING_K = 240;
const SPRING_C = 2 * Math.sqrt(SPRING_K) * 0.92;
const FLING_SPEED = 380; // px/s
const DRAG_SLOP = 6; // px
const TWEEN_MS = 720;

/**
 * Flipbook: dupla página no desktop, página única no mobile. A folha dobra de verdade a partir do ponto
 * que o leitor segura (em qualquer parte da página), com verso, sombra e soltura com mola e inércia.
 * Teclado, botões, clique, sumário, contador e modo leitura simples (sem animação).
 * Tela cheia: API nativa quando existe; onde não existe (iPhone), o livro cobre a janela inteira.
 * Respeita prefers-reduced-motion. Ver ADR-0005.
 * Páginas diagramadas: links funcionam dentro da página, e [data-goto="n"] leva à página de índice n.
 */
export function FlipbookViewer({ pages, title, kind = "Catálogo", pageSize }: { pages: FlipPage[]; title: string; kind?: string; pageSize?: PageSize }) {
  const [spread, setSpread] = useState(2);
  const [index, setIndex] = useState(0);
  const [simple, setSimple] = useState(false);
  const [toc, setToc] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [flip, setFlip] = useState<Flip | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  /** Tela cheia: altura que o livro ocupava na página (guarda o lugar para a rolagem não pular), ou null. */
  const [fullFrom, setFullFrom] = useState<number | null>(null);
  const full = fullFrom != null;

  const sectionRef = useRef<HTMLElement>(null);
  const fullButtonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const backWrapRef = useRef<HTMLDivElement>(null);
  const flapShadeRef = useRef<HTMLDivElement>(null);
  const flapGradRef = useRef<HTMLDivElement>(null);
  const castRef = useRef<HTMLDivElement>(null);
  const castGradRef = useRef<HTMLDivElement>(null);

  const flipRef = useRef<Flip | null>(null);
  const p0 = useRef<Vec>({ x: 0, y: 0 });
  const p = useRef<Vec>({ x: 0, y: 0 });
  const vel = useRef<Vec>({ x: 0, y: 0 });
  const motion = useRef<Motion>({ kind: "idle" });
  const raf = useRef<number | null>(null);
  const lastT = useRef(0);
  const tickRef = useRef<(now: number) => void>(() => {});
  const pointer = useRef<{ id: number; start: Vec; pending: boolean; samples: { t: number; x: number; y: number }[] } | null>(null);
  const swipeX = useRef<number | null>(null);
  const queued = useRef<{ dir: 1 | -1; grabY?: number } | null>(null);

  useEffect(() => {
    // Em tela cheia, o celular deitado também mostra a página dupla.
    const mq = window.matchMedia(full ? "(min-width: 900px), (min-width: 560px) and (orientation: landscape)" : "(min-width: 900px)");
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setSpread(mq.matches ? 2 : 1);
      setReduced(rm.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    rm.addEventListener("change", apply);
    return () => {
      mq.removeEventListener("change", apply);
      rm.removeEventListener("change", apply);
    };
  }, [full]);

  // Sair pela tecla Esc ou pelo gesto do sistema encerra a tela cheia nativa sem passar pelo botão.
  useEffect(() => {
    let native = false;
    const onChange = () => {
      const now = document.fullscreenElement === sectionRef.current;
      if (native && !now) setFullFrom(null);
      native = now;
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Enquanto está em tela cheia: trava a rolagem da página, mantém o foco dentro do livro e o devolve ao sair.
  useEffect(() => {
    if (!full) return;
    const button = fullButtonRef.current;
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!document.fullscreenElement) setFullFrom(null);
        return;
      }
      if (e.key !== "Tab" || !sectionRef.current) return;
      const items = [...sectionRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), [tabindex='0']")];
      const at = items.indexOf(document.activeElement as HTMLElement);
      if (at === -1 || at === (e.shiftKey ? 0 : items.length - 1)) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0]?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      html.style.overflow = overflow;
      button?.focus({ preventScroll: true });
    };
  }, [full]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => () => { if (raf.current != null) cancelAnimationFrame(raf.current); }, []);

  const step = simple ? 1 : spread;
  // No CMS a prévia pode perder páginas enquanto está aberta: nunca aponta para além do fim.
  const first = Math.floor(Math.max(0, Math.min(index, pages.length - 1)) / step) * step;
  const visible = pages.slice(first, first + step);
  const book = !simple; // modo livro (com dobra)
  const W = step === 2 ? size.w / 2 : size.w;
  const H = size.h;
  const spineX = step === 2 ? W : 0;
  const leftRect: Rect = { x: 0, y: 0, w: W, h: H };
  const rightRect: Rect = { x: W, y: 0, w: W, h: H };

  // Pré-carrega as páginas vizinhas para o verso e a página de baixo aparecerem na hora.
  useEffect(() => {
    for (let i = Math.max(0, first - 2); i < Math.min(pages.length, first + step + 2); i++) {
      const { url } = pages[i];
      if (!url) continue;
      const img = new Image();
      img.src = url;
    }
  }, [first, step, pages]);

  /** Monta a virada para a direção pedida, ou null se não há página para virar. */
  const buildFlip = useCallback(
    (dir: 1 | -1): Flip | null => {
      if (W <= 0 || H <= 0) return null;
      if (step === 2) {
        if (dir === 1) {
          const front = pages[first + 1];
          if (!front || !pages[first + 2]) return null;
          return { sheet: rightRect, backRect: leftRect, oppositeRect: leftRect, front, back: pages[first + 2], under: pages[first + 3] ?? null, opposite: pages[first] ?? null, spineX, commitAt: "turned", delta: 2 };
        }
        if (first === 0) return null;
        const front = pages[first];
        return { sheet: leftRect, backRect: rightRect, oppositeRect: pages[first + 1] ? rightRect : null, front, back: pages[first - 1] ?? null, under: pages[first - 2] ?? null, opposite: pages[first + 1] ?? null, spineX, commitAt: "turned", delta: -2 };
      }
      // Página única: a lombada é a borda esquerda; a folha que sai vai para fora do quadro.
      const offRect: Rect = { x: -W, y: 0, w: W, h: H };
      if (dir === 1) {
        if (!pages[first + 1]) return null;
        return { sheet: leftRect, backRect: offRect, oppositeRect: null, front: pages[first], back: "blank", under: pages[first + 1], opposite: null, spineX: 0, commitAt: "turned", delta: 1 };
      }
      if (first === 0) return null;
      return { sheet: leftRect, backRect: offRect, oppositeRect: null, front: pages[first - 1], back: "blank", under: pages[first], opposite: null, spineX: 0, commitAt: "flat", delta: -1 };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [W, H, step, first, pages, spineX],
  );

  /** Desenha a dobra para a posição atual de P (escrita direta no DOM, sem re-render). */
  const paint = useCallback(() => {
    const f = flipRef.current;
    const front = frontRef.current;
    const back = backRef.current;
    const backWrap = backWrapRef.current;
    const flapShade = flapShadeRef.current;
    const cast = castRef.current;
    if (!f || !front || !back || !backWrap || !flapShade || !cast) return;
    const s = Math.sign(f.sheet.x + f.sheet.w / 2 - f.spineX) || 1;
    const fold = (p0.current.x - p.current.x) * s > 0.5 ? foldLine(p0.current, p.current) : null;
    if (!fold) {
      front.style.clipPath = "none";
      backWrap.style.visibility = "hidden";
      cast.style.visibility = "hidden";
      return;
    }
    const sheetPoly = rectPolygon(f.sheet);
    const stay = clipPolygon(sheetPoly, fold, -1);
    const folded = clipPolygon(sheetPoly, fold, 1);
    front.style.clipPath = polygonCss(stay);

    const [a, b, c, d, e, g] = backMatrix(fold, f.spineX);
    back.style.transform = `matrix(${a}, ${b}, ${c}, ${d}, ${e}, ${g})`;
    back.style.clipPath = polygonCss(folded.map((q) => mirrorSpine(q, f.spineX)));
    flapShade.style.clipPath = polygonCss(folded.map((q) => reflect(q, fold)));
    backWrap.style.visibility = "visible";

    cast.style.clipPath = polygonCss(folded);
    cast.style.visibility = "visible";

    const reach = Math.max(24, Math.hypot(p0.current.x - p.current.x, p0.current.y - p.current.y) / 2);
    const progress = turnProgress(p0.current, p.current, f.spineX);
    const strength = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, progress * 1.15));
    const place = (el: HTMLDivElement | null, axis: Vec) => {
      if (!el) return;
      const angle = (Math.atan2(axis.y, axis.x) * 180) / Math.PI;
      el.style.transform = `translate(${fold.mid.x}px, ${fold.mid.y}px) rotate(${angle}deg) translate(0, -5000px)`;
    };
    // Verso: leve sombra na dobra, brilho logo depois (a curvatura do papel) e escurece no fim.
    place(flapGradRef.current, { x: -fold.normal.x, y: -fold.normal.y });
    if (flapGradRef.current)
      flapGradRef.current.style.background = `linear-gradient(to right, rgba(0,0,0,${0.22 * strength}) 0px, rgba(255,255,255,${0.16 * strength}) ${reach * 0.18}px, rgba(255,255,255,0) ${reach * 0.55}px, rgba(0,0,0,${0.08 * strength}) ${reach}px)`;
    // Sombra que a folha projeta na página que aparece embaixo.
    place(castGradRef.current, fold.normal);
    if (castGradRef.current)
      castGradRef.current.style.background = `linear-gradient(to right, rgba(0,0,0,${0.5 * strength}) 0px, rgba(0,0,0,${0.18 * strength}) ${Math.min(36, reach * 0.3)}px, rgba(0,0,0,0) ${Math.min(140, reach)}px)`;
  }, []);

  const finish = useCallback(
    (turned: boolean) => {
      const f = flipRef.current;
      if (raf.current != null) cancelAnimationFrame(raf.current);
      raf.current = null;
      motion.current = { kind: "idle" };
      flipRef.current = null;
      if (f && turned === (f.commitAt === "turned")) setIndex(Math.max(0, Math.min(pages.length - 1, first + f.delta)));
      setFlip(null);
    },
    [first, pages.length],
  );

  const tick = useCallback(
    (now: number) => {
      const f = flipRef.current;
      const m = motion.current;
      if (!f || m.kind === "idle" || m.kind === "drag") {
        raf.current = null;
        return;
      }
      const dt = Math.min(1 / 30, Math.max(0.001, (now - lastT.current) / 1000));
      lastT.current = now;
      if (m.kind === "tween") {
        const t = Math.min(1, (now - m.startedAt) / m.duration);
        const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const raw = { x: m.from.x + (m.to.x - m.from.x) * k, y: m.from.y + (m.to.y - m.from.y) * k - Math.sin(Math.PI * k) * m.lift };
        p.current = constrainToSpine(raw, p0.current, f.spineX, H);
        paint();
        if (t >= 1) return finish(m.turned);
      } else {
        // Mola amortecida em 2D, com subpassos para estabilidade.
        const n = 4;
        const h = dt / n;
        let { x, y } = p.current;
        let { x: vx, y: vy } = vel.current;
        for (let i = 0; i < n; i++) {
          vx += (SPRING_K * (m.target.x - x) - SPRING_C * vx) * h;
          vy += (SPRING_K * (m.target.y - y) - SPRING_C * vy) * h;
          x += vx * h;
          y += vy * h;
        }
        const c = constrainToSpine({ x, y }, p0.current, f.spineX, H);
        p.current = c;
        vel.current = { x: vx, y: vy };
        paint();
        const close = Math.hypot(m.target.x - c.x, m.target.y - c.y) < 0.75 && Math.hypot(vx, vy) < 30;
        if (close || now - m.startedAt > 1600) return finish(m.turned);
      }
      raf.current = requestAnimationFrame((t) => tickRef.current(t));
    },
    [H, paint, finish],
  );
  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  const run = useCallback(
    (m: Motion) => {
      motion.current = m;
      lastT.current = performance.now();
      if (raf.current == null) raf.current = requestAnimationFrame((t) => tickRef.current(t));
    },
    [],
  );

  /** Termina na hora qualquer virada em andamento (para um novo gesto ou comando não esperar). */
  const settleNow = useCallback(() => {
    const m = motion.current;
    if (!flipRef.current) return;
    if (m.kind === "spring" || m.kind === "tween") finish(m.turned);
    else finish(false);
  }, [finish]);

  // Quando a virada é montada, aplica a geometria inicial antes da pintura do navegador.
  useLayoutEffect(() => {
    flipRef.current = flip;
    if (flip) paint();
  }, [flip, paint]);

  const startTween = useCallback(
    (f: Flip, grabY: number) => {
      const s = Math.sign(f.sheet.x + f.sheet.w / 2 - f.spineX) || 1;
      const outerX = s > 0 ? f.sheet.x + f.sheet.w : f.sheet.x;
      const y = Math.max(H * 0.08, Math.min(H * 0.96, grabY));
      p0.current = { x: outerX - s * 0.5, y };
      const turnedPos = mirrorSpine(p0.current, f.spineX);
      const fromTurned = f.commitAt === "flat";
      p.current = fromTurned ? turnedPos : { ...p0.current };
      vel.current = { x: 0, y: 0 };
      flipRef.current = f;
      setFlip(f);
      run({ kind: "tween", from: p.current, to: fromTurned ? p0.current : turnedPos, lift: H * 0.08 * (y / H), startedAt: performance.now(), duration: TWEEN_MS, turned: !fromTurned });
    },
    [H, run],
  );

  const go = useCallback(
    (dir: 1 | -1, grabY?: number) => {
      if (flipRef.current) {
        // Uma virada ainda está em curso: termina agora e vira de novo logo depois de atualizar a página.
        queued.current = { dir, grabY };
        settleNow();
        return;
      }
      if (!book || reduced) {
        setIndex((i) => Math.max(0, Math.min(pages.length - 1, Math.floor(i / step) * step + dir * step)));
        return;
      }
      const f = buildFlip(dir);
      if (!f) return;
      startTween(f, grabY ?? H * 0.88);
    },
    [settleNow, book, reduced, pages.length, step, buildFlip, startTween, H],
  );

  useEffect(() => {
    if (flip || !queued.current) return;
    const q = queued.current;
    queued.current = null;
    go(q.dir, q.grabY);
  }, [flip, go]);

  function toggleFull() {
    settleNow();
    if (full) {
      setFullFrom(null);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      return;
    }
    const el = sectionRef.current;
    if (!el) return;
    setFullFrom(el.offsetHeight);
    // Sem suporte ou recusada pelo navegador: fica a versão que cobre a janela.
    if (document.fullscreenEnabled) el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    else if (e.key === "Home") setIndex(0);
    else if (e.key === "End") setIndex(pages.length - 1);
    else return;
    e.preventDefault();
  }

  const local = (e: React.PointerEvent): Vec => {
    const r = rootRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if ((e.target as Element).closest("a, [data-goto]")) return; // link dentro da página: não vira a folha
    if (!book) {
      swipeX.current = e.clientX;
      return;
    }
    settleNow();
    const pt = local(e);
    pointer.current = { id: e.pointerId, start: pt, pending: true, samples: [{ t: e.timeStamp, ...pt }] };
    rootRef.current?.setPointerCapture(e.pointerId);
  }

  function onClick(e: React.MouseEvent) {
    const to = (e.target as Element).closest<HTMLElement>("[data-goto]")?.dataset.goto;
    if (to == null) return;
    settleNow();
    setIndex(Math.max(0, Math.min(pages.length - 1, Number(to) || 0)));
    rootRef.current?.focus({ preventScroll: true });
  }

  function onPointerMove(e: React.PointerEvent) {
    const ptr = pointer.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    const pt = local(e);
    ptr.samples.push({ t: e.timeStamp, ...pt });
    if (ptr.samples.length > 8) ptr.samples.shift();
    const dx = pt.x - ptr.start.x;
    const dy = pt.y - ptr.start.y;
    if (ptr.pending) {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      ptr.pending = false;
      const dir: 1 | -1 = step === 2 ? (ptr.start.x >= spineX ? 1 : -1) : dx < 0 ? 1 : -1;
      const f = buildFlip(dir);
      if (!f) {
        pointer.current = null;
        return;
      }
      if (f.commitAt === "flat") {
        // Folha que volta (página única): segura pela borda externa, que vem de fora do quadro.
        p0.current = { x: f.sheet.x + f.sheet.w, y: ptr.start.y };
      } else {
        p0.current = {
          x: Math.max(f.sheet.x + 1, Math.min(f.sheet.x + f.sheet.w - 1, ptr.start.x)),
          y: Math.max(1, Math.min(H - 1, ptr.start.y)),
        };
      }
      flipRef.current = f;
      motion.current = { kind: "drag" };
      setGrabbing(true);
      setFlip(f);
    }
    const f = flipRef.current;
    if (!f) return;
    // Papel preso na lombada gira pouco quando seguro pelo meio e livremente pelos cantos:
    // o movimento vertical é amortecido conforme a distância do ponto segurado até o centro da altura.
    const edge = Math.min(1, Math.abs(p0.current.y - H / 2) / (H / 2));
    const dyEff = dy * (0.3 + 0.7 * edge * edge);
    const raw =
      f.commitAt === "flat"
        ? { x: mirrorSpine(p0.current, f.spineX).x + 2 * dx, y: p0.current.y + dyEff }
        : { x: p0.current.x + dx, y: p0.current.y + dyEff };
    p.current = constrainToSpine(raw, p0.current, f.spineX, H);
    if (raf.current == null) {
      raf.current = requestAnimationFrame(() => {
        raf.current = null;
        paint();
      });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!book) {
      if (swipeX.current == null) return;
      const dx = e.clientX - swipeX.current;
      swipeX.current = null;
      if (Math.abs(dx) > (rootRef.current?.clientWidth ?? 600) * 0.18) go(dx < 0 ? 1 : -1);
      return;
    }
    const ptr = pointer.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    pointer.current = null;
    setGrabbing(false);
    if (ptr.pending) {
      // Clique/toque sem arrastar: vira a partir da altura do clique.
      if (e.type === "pointercancel") return;
      const forward = step === 2 ? ptr.start.x >= spineX : ptr.start.x >= W / 2;
      go(forward ? 1 : -1, ptr.start.y);
      return;
    }
    const f = flipRef.current;
    if (!f) return;
    if (raf.current != null) cancelAnimationFrame(raf.current);
    raf.current = null;
    // Velocidade a partir das últimas amostras (~100 ms).
    const now = ptr.samples[ptr.samples.length - 1];
    const old = ptr.samples.find((smp) => now.t - smp.t <= 100) ?? ptr.samples[0];
    const span = Math.max(1, now.t - old.t) / 1000;
    const scaleX = f.commitAt === "flat" ? 2 : 1;
    vel.current = { x: ((now.x - old.x) / span) * scaleX, y: (now.y - old.y) / span };
    const s = Math.sign(f.sheet.x + f.sheet.w / 2 - f.spineX) || 1;
    const progress = turnProgress(p0.current, p.current, f.spineX);
    const towardSpine = -vel.current.x * s;
    const turned = towardSpine > FLING_SPEED ? true : towardSpine < -FLING_SPEED ? false : progress > 0.5;
    if (reduced) return finish(turned);
    run({ kind: "spring", target: turned ? mirrorSpine(p0.current, f.spineX) : { ...p0.current }, turned, startedAt: performance.now() });
  }

  if (pages.length === 0) return null;
  const label = visible.length > 1 ? `Páginas ${first + 1}–${first + visible.length} de ${pages.length}` : `Página ${first + 1} de ${pages.length}`;
  const canPrev = first > 0;
  const canNext = first + step < pages.length;
  // Em tela cheia o livro cresce até encostar na largura ou na altura livre, sem deformar a página.
  const ratio = pageSize ? (step * pageSize.w) / pageSize.h : 0;
  const stageStyle = pageSize ? { aspectRatio: ratio, width: full ? `min(100cqw, calc(100cqh * ${ratio}))` : `min(100%, calc(80vh * ${ratio}))` } : undefined;
  const stageSize = pageSize ? (full ? "touch-none" : "touch-pan-y max-w-6xl") : full
    ? `touch-none ${simple ? "h-full w-full" : step === 1 ? "aspect-[4/5] w-[min(100cqw,80cqh)]" : "aspect-[16/9] w-[min(100cqw,calc(100cqh*16/9))]"}`
    : `touch-pan-y w-full max-w-6xl ${step === 1 ? "aspect-[4/5] max-h-[75vh]" : "aspect-[16/9]"}`;
  // Celular deitado: os botões vão para os lados do livro, que fica com a altura toda.
  const sideNav = full && !simple ? "[@media(max-height:500px)_and_(min-width:780px)]:absolute [@media(max-height:500px)_and_(min-width:780px)]:inset-x-3 [@media(max-height:500px)_and_(min-width:780px)]:bottom-2 [@media(max-height:500px)_and_(min-width:780px)]:justify-between [@media(max-height:500px)_and_(min-width:780px)]:pointer-events-none [@media(max-height:500px)_and_(min-width:780px)]:*:pointer-events-auto" : "";

  return (
    <div style={full ? { minHeight: fullFrom } : undefined}>
      <section
        ref={sectionRef}
        aria-label={`${kind}: ${title}`}
        onKeyDown={full ? onKey : undefined}
        className={`dark-surface bg-dark-canvas text-dark-ink ${full ? "fixed inset-0 z-[100] flex flex-col px-3 py-2 md:px-6 md:py-4" : "rounded-sm p-4 md:p-8"}`}
      >
        <div className={`${full ? "mb-2" : "mb-4"} flex flex-wrap items-center justify-between gap-3 text-sm`}>
          <p aria-live="polite">{label}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setToc((t) => !t)} aria-expanded={toc} className="rounded border border-white/30 px-3 py-1">Sumário</button>
            <button type="button" onClick={() => { settleNow(); setSimple((s) => !s); }} aria-pressed={simple} className="rounded border border-white/30 px-3 py-1">{simple ? "Modo livro" : "Modo leitura simples"}</button>
            <button ref={fullButtonRef} type="button" onClick={toggleFull} className="rounded border border-white/30 px-3 py-1">{full ? "Sair da tela cheia" : "Tela cheia"}</button>
          </div>
        </div>
        {toc && (
          <ol className={`${full ? "mb-2 max-h-[40%] shrink-0" : "mb-4 max-h-56"} grid grid-cols-2 gap-1 overflow-auto rounded bg-white/5 p-3 text-sm md:grid-cols-4`}>
            {pages.map((pg, i) => (
              <li key={i}><button type="button" onClick={() => { settleNow(); setIndex(i); setToc(false); }} className="hover:underline">{i + 1}. {pg.caption ?? pg.alt}</button></li>
            ))}
          </ol>
        )}
        <div className={full ? "flex min-h-0 flex-1 items-center justify-center [container-type:size]" : undefined}>
          <div
            ref={rootRef}
            tabIndex={0}
            role="group"
            aria-roledescription="livro"
            aria-label="Use as setas do teclado, clique ou arraste qualquer parte da página para virar"
            onKeyDown={full ? undefined : onKey}
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={stageStyle}
            className={`relative mx-auto ${stageSize} select-none ${step === 1 ? "overflow-hidden" : ""} ${book ? (grabbing ? "cursor-grabbing" : "cursor-grab") : ""}`}
          >
            {size.w > 0 && !flip && visible.map((pg, i) => (
              <PageFace size={pageSize} key={first + i} page={pg} rect={i === 0 ? leftRect : rightRect} spine={step === 2 ? (i === 0 ? "right" : "left") : null} />
            ))}
            {flip && (
              <>
                {flip.oppositeRect && <PageFace size={pageSize} page={flip.opposite} rect={flip.oppositeRect} spine={step === 2 ? (flip.oppositeRect.x < spineX ? "right" : "left") : null} />}
                <PageFace size={pageSize} page={flip.under} rect={flip.sheet} spine={step === 2 ? (flip.sheet.x < spineX ? "right" : "left") : null} />
                <div ref={castRef} className="pointer-events-none absolute inset-0 overflow-hidden" style={{ visibility: "hidden" }}>
                  <div ref={castGradRef} className="absolute left-0 top-0 h-[10000px] w-[4000px] origin-top-left" />
                </div>
                <div ref={frontRef} className="pointer-events-none absolute inset-0" style={{ willChange: "clip-path" }}>
                  <PageFace size={pageSize} page={flip.front} rect={flip.sheet} spine={step === 2 ? (flip.sheet.x < spineX ? "right" : "left") : null} />
                </div>
                <div ref={backWrapRef} className="pointer-events-none absolute inset-0" style={{ visibility: "hidden", filter: "drop-shadow(0 3px 10px rgba(0,0,0,0.35))" }}>
                  <div ref={backRef} className="absolute inset-0 origin-top-left" style={{ willChange: "transform, clip-path" }}>
                    <PageFace size={pageSize} page={flip.back} rect={flip.backRect} spine={step === 2 ? (flip.backRect.x < spineX ? "right" : "left") : null} />
                  </div>
                  <div ref={flapShadeRef} className="absolute inset-0 overflow-hidden">
                    <div ref={flapGradRef} className="absolute left-0 top-0 h-[10000px] w-[4000px] origin-top-left" />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
        <div className={`${full ? "mt-2" : "mt-4"} flex items-center justify-center gap-3 ${sideNav}`}>
          <button type="button" onClick={() => go(-1)} disabled={!canPrev} className="rounded border border-white/30 px-4 py-2 disabled:opacity-40">← Anterior</button>
          <button type="button" onClick={() => go(1)} disabled={!canNext} className="rounded border border-white/30 px-4 py-2 disabled:opacity-40">Próxima →</button>
        </div>
      </section>
    </div>
  );
}

function PageFace({ page, rect, spine, size }: { size?: PageSize; page: FaceContent; rect: Rect; spine: "left" | "right" | null }) {
  if (!page) return null;
  const gutter = spine === "right" ? "linear-gradient(to left, rgba(0,0,0,0.14), transparent 9%)" : spine === "left" ? "linear-gradient(to right, rgba(0,0,0,0.14), transparent 9%)" : undefined;
  if (size && page !== "blank" && page.node) {
    return (
      <div className="pointer-events-none absolute overflow-hidden paper bg-[#fbfaf6] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
        <div className="origin-top-left" style={{ width: size.w, height: size.h, transform: `scale(${rect.w / size.w})` }}>{page.node}</div>
        {gutter && <div className="absolute inset-0" style={{ backgroundImage: gutter }} />}
      </div>
    );
  }
  return (
    <figure
      className="pointer-events-none absolute m-0 flex items-center justify-center paper bg-[#fbfaf6] p-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] md:p-6"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, backgroundImage: page === "blank" ? "linear-gradient(to right, #f1efe8, #fbfaf6)" : gutter }}
    >
      {page !== "blank" && (
        <>
          {page.text && (
            <div className="max-h-full w-full max-w-md overflow-hidden px-2 text-center text-ink">
              {page.text.title && <p className="font-serif text-2xl text-navy md:text-4xl">{page.text.title}</p>}
              {page.text.body && <p className="mt-4 whitespace-pre-line text-xs leading-relaxed md:text-base">{page.text.body}</p>}
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {page.url && <img src={page.url} alt={page.alt} draggable={false} className="max-h-full max-w-full object-contain" />}
          {page.caption && <figcaption className="absolute bottom-2 left-0 right-0 text-center text-xs text-ink/70">{page.caption}</figcaption>}
        </>
      )}
    </figure>
  );
}
