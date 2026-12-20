"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type FlipPage = { url: string; alt: string; caption?: string | null; href?: string };

/**
 * Flipbook: dupla página no desktop, página única no mobile. Arraste com prévia, animação
 * interrompível, teclado, sumário, contador, e modo leitura simples (sem animação).
 * Respeita prefers-reduced-motion. Não promete física perfeita (ver ADR-0005).
 */
export function FlipbookViewer({ pages, title }: { pages: FlipPage[]; title: string }) {
  const [spread, setSpread] = useState(2);
  const [index, setIndex] = useState(0);
  const [simple, setSimple] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [toc, setToc] = useState(false);
  const [reduced, setReduced] = useState(false);
  const start = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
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
  }, []);

  const step = simple ? 1 : spread;
  const first = Math.floor(index / step) * step;
  const visible = pages.slice(first, first + step);
  const go = useCallback((dir: 1 | -1) => setIndex((i) => Math.max(0, Math.min(pages.length - 1, Math.floor(i / step) * step + dir * step))), [pages.length, step]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" || e.key === "PageDown") go(1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go(-1);
    else if (e.key === "Home") setIndex(0);
    else if (e.key === "End") setIndex(pages.length - 1);
    else return;
    e.preventDefault();
  }

  function onPointerDown(e: React.PointerEvent) {
    start.current = e.clientX;
    setDragging(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (start.current == null) return;
    setDragX(e.clientX - start.current);
  }
  function onPointerUp() {
    if (start.current == null) return;
    const width = rootRef.current?.clientWidth ?? 600;
    if (Math.abs(dragX) > width * 0.18) go(dragX < 0 ? 1 : -1); // passou do limiar → vira; senão reverte
    start.current = null;
    setDragging(false);
    setDragX(0);
  }

  if (pages.length === 0) return null;
  const tilt = reduced || simple ? 0 : Math.max(-14, Math.min(14, dragX / 25));
  const label = visible.length > 1 ? `Páginas ${first + 1}–${first + visible.length} de ${pages.length}` : `Página ${first + 1} de ${pages.length}`;

  return (
    <section aria-label={`Catálogo: ${title}`} className="dark-surface rounded-sm bg-dark-canvas p-4 text-dark-ink md:p-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p aria-live="polite">{label}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setToc((t) => !t)} aria-expanded={toc} className="rounded border border-white/30 px-3 py-1">Sumário</button>
          <button type="button" onClick={() => setSimple((s) => !s)} aria-pressed={simple} className="rounded border border-white/30 px-3 py-1">{simple ? "Modo livro" : "Modo leitura simples"}</button>
        </div>
      </div>
      {toc && (
        <ol className="mb-4 grid max-h-56 grid-cols-2 gap-1 overflow-auto rounded bg-white/5 p-3 text-sm md:grid-cols-4">
          {pages.map((p, i) => (
            <li key={i}><button type="button" onClick={() => { setIndex(i); setToc(false); }} className="hover:underline">{i + 1}. {p.caption ?? p.alt}</button></li>
          ))}
        </ol>
      )}
      <div
        ref={rootRef}
        tabIndex={0}
        role="group"
        aria-roledescription="livro"
        aria-label="Use as setas do teclado ou arraste para virar as páginas"
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative mx-auto flex aspect-[16/9] w-full max-w-6xl touch-pan-y select-none items-stretch justify-center gap-0 [perspective:2000px]"
      >
        {visible.map((p, i) => (
          <figure
            key={first + i}
            className="relative flex flex-1 items-center justify-center bg-[#fbfaf6] p-3 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] md:p-6"
            style={{
              transform: `rotateY(${i === visible.length - 1 && dragX < 0 ? tilt : i === 0 && dragX > 0 ? tilt : 0}deg)`,
              transformOrigin: i === 0 && visible.length > 1 ? "right center" : "left center",
              transition: !dragging ? "transform 250ms ease-out" : "none",
              backgroundImage: visible.length > 1 ? (i === 0 ? "linear-gradient(to left, rgba(0,0,0,0.12), transparent 8%)" : "linear-gradient(to right, rgba(0,0,0,0.12), transparent 8%)") : undefined,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={p.alt} draggable={false} className="max-h-full max-w-full object-contain" />
            {p.caption && <figcaption className="absolute bottom-2 left-0 right-0 text-center text-xs text-ink/70">{p.caption}</figcaption>}
          </figure>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" onClick={() => go(-1)} disabled={first === 0} className="rounded border border-white/30 px-4 py-2 disabled:opacity-40">← Anterior</button>
        <button type="button" onClick={() => go(1)} disabled={first + step >= pages.length} className="rounded border border-white/30 px-4 py-2 disabled:opacity-40">Próxima →</button>
      </div>
    </section>
  );
}
