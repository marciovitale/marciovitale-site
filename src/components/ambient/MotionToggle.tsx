"use client";
import { useSyncExternalStore } from "react";
import { isMotionPaused, MOTION_EVENT, MOTION_KEY } from "./Ambient";

function subscribe(onChange: () => void) {
  addEventListener(MOTION_EVENT, onChange);
  return () => removeEventListener(MOTION_EVENT, onChange);
}

/** Movimento contínuo precisa de um jeito de parar (WCAG 2.2.2). A escolha fica guardada no navegador. */
export function MotionToggle() {
  const paused = useSyncExternalStore(subscribe, isMotionPaused, () => false);
  function toggle() {
    try { localStorage.setItem(MOTION_KEY, paused ? "0" : "1"); } catch { return; }
    dispatchEvent(new Event(MOTION_EVENT));
  }
  return (
    <button type="button" onClick={toggle} className="underline underline-offset-4">
      {paused ? "Ativar animação do fundo" : "Pausar animação do fundo"}
    </button>
  );
}
