"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Img = { url: string; alt: string; width: number | null; height: number | null };
type Hotspot = { x: number; y: number; w: number; h: number; caption: string };

const MIN = 1;
const MAX = 6;

/**
 * Modo "explode": inspeção da obra com zoom progressivo, pan, lupa por hotspots cadastrados,
 * tela cheia, teclado e toque. Nunca altera a imagem nem gera detalhes inexistentes.
 */
export function ArtViewer({ image, hotspots, title }: { image: Img; hotspots: Hotspot[]; title: string }) {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pinch = useRef<{ d: number; s: number } | null>(null);

  const clamp = useCallback((s: number, p: { x: number; y: number }) => {
    const el = stageRef.current;
    if (!el) return p;
    const maxX = (el.clientWidth * (s - 1)) / 2;
    const maxY = (el.clientHeight * (s - 1)) / 2;
    return { x: Math.max(-maxX, Math.min(maxX, p.x)), y: Math.max(-maxY, Math.min(maxY, p.y)) };
  }, []);

  const zoomTo = useCallback(
    (s: number, p = pos) => {
      const ns = Math.max(MIN, Math.min(MAX, s));
      setScale(ns);
      setPos(ns === 1 ? { x: 0, y: 0 } : clamp(ns, p));
    },
    [clamp, pos],
  );

  const reset = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
    setActive(null);
  }, []);

  const focusHotspot = (i: number) => {
    const h = hotspots[i];
    const el = stageRef.current;
    if (!h || !el) return;
    const s = Math.min(MAX, Math.max(2, 0.6 / Math.max(h.w, h.h)));
    const cx = (h.x + h.w / 2 - 0.5) * el.clientWidth;
    const cy = (h.y + h.h / 2 - 0.5) * el.clientHeight;
    setActive(i);
    setScale(s);
    setPos(clamp(s, { x: -cx * s, y: -cy * s }));
  };

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const step = 60;
      if (e.key === "Escape") close();
      else if (e.key === "+" || e.key === "=") zoomTo(scale * 1.25);
      else if (e.key === "-") zoomTo(scale / 1.25);
      else if (e.key === "0") reset();
      else if (e.key === "ArrowLeft") setPos((p) => clamp(scale, { x: p.x + step, y: p.y }));
      else if (e.key === "ArrowRight") setPos((p) => clamp(scale, { x: p.x - step, y: p.y }));
      else if (e.key === "ArrowUp") setPos((p) => clamp(scale, { x: p.x, y: p.y + step }));
      else if (e.key === "ArrowDown") setPos((p) => clamp(scale, { x: p.x, y: p.y - step }));
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  });

  function close() {
    setOpen(false);
    reset();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    triggerRef.current?.focus();
  }

  function onPointerDown(e: React.PointerEvent) {
    if (scale === 1) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    setPos(clamp(scale, { x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
  }
  function onTouchMove(e: React.TouchEvent) {
    if (e.touches.length !== 2) return;
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (!pinch.current) pinch.current = { d, s: scale };
    else zoomTo(pinch.current.s * (d / pinch.current.d));
  }

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="rounded border border-navy px-4 py-2 text-sm font-medium text-navy hover:bg-navy hover:text-canvas">
        Inspecionar detalhes (zoom)
      </button>
      {open && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`Inspeção: ${title}`} tabIndex={-1} className="dark-surface fixed inset-0 z-50 flex flex-col bg-dark-canvas text-dark-ink outline-none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <p className="font-display text-lg">{title}</p>
            <div className="flex flex-wrap items-center gap-2 text-sm" role="toolbar" aria-label="Controles de zoom">
              <button type="button" onClick={() => zoomTo(scale / 1.25)} className="rounded border border-white/30 px-3 py-1" aria-label="Diminuir zoom">−</button>
              <span aria-live="polite" className="w-14 text-center tabular-nums">{Math.round(scale * 100)}%</span>
              <button type="button" onClick={() => zoomTo(scale * 1.25)} className="rounded border border-white/30 px-3 py-1" aria-label="Aumentar zoom">+</button>
              <button type="button" onClick={reset} className="rounded border border-white/30 px-3 py-1">Redefinir</button>
              <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : dialogRef.current?.requestFullscreen())} className="rounded border border-white/30 px-3 py-1">Tela cheia</button>
              <button type="button" onClick={close} className="rounded bg-dark-ink px-3 py-1 text-dark-canvas">Fechar</button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <div
              ref={stageRef}
              className="relative min-h-0 flex-1 touch-none overflow-hidden"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => (drag.current = null)}
              onTouchMove={onTouchMove}
              onTouchEnd={() => (pinch.current = null)}
              onWheel={(e) => zoomTo(scale * (e.deltaY < 0 ? 1.1 : 0.9))}
              onDoubleClick={() => (scale > 1 ? reset() : zoomTo(2.5))}
              style={{ cursor: scale > 1 ? "grab" : "zoom-in" }}
            >
              <div className="absolute inset-0 flex items-center justify-center p-4" style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`, transition: drag.current ? "none" : "transform 200ms ease-out" }}>
                <div className="relative max-h-full max-w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={image.alt} draggable={false} className="max-h-[78vh] max-w-full select-none object-contain" />
                  {hotspots.map((h, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => focusHotspot(i)}
                      aria-label={`Detalhe ${i + 1}: ${h.caption}`}
                      className={`absolute border-2 ${active === i ? "border-accent" : "border-white/70"} hover:border-accent`}
                      style={{ left: `${h.x * 100}%`, top: `${h.y * 100}%`, width: `${h.w * 100}%`, height: `${h.h * 100}%` }}
                    />
                  ))}
                </div>
              </div>
            </div>
            {hotspots.length > 0 && (
              <aside className="max-h-48 overflow-auto border-t border-white/10 p-4 lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
                <h2 className="mb-2 text-sm uppercase tracking-widest text-dark-ink/60">Detalhes</h2>
                <ol className="space-y-2">
                  {hotspots.map((h, i) => (
                    <li key={i}>
                      <button type="button" onClick={() => focusHotspot(i)} className={`text-left hover:underline ${active === i ? "text-accent" : ""}`}>
                        {i + 1}. {h.caption}
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>
          <p className="border-t border-white/10 px-4 py-2 text-xs text-dark-ink/60">Teclado: + e − para zoom, setas para mover, 0 para redefinir, Esc para fechar. Toque: pinça para zoom, arraste para mover.</p>
        </div>
      )}
    </>
  );
}
