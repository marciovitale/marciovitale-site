"use client";
import { useEffect, useRef, useState } from "react";

type Props = {
  /** Áudio gravado (ElevenLabs). Sem ele, o botão não aparece: a voz do navegador é ruim demais para o site. */
  audioUrl?: string | null;
  label?: string;
  tone?: "light" | "dark";
};

/** Botão "Ouvir" de qualquer texto do site. */
export function NarrationPlayer({ audioUrl, label = "Ouvir este texto", tone = "light" }: Props) {
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [progress, setProgress] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  if (!audioUrl) return null;

  const toggle = () => {
    if (!audio.current) {
      const a = new Audio(audioUrl);
      a.addEventListener("timeupdate", () => setProgress(a.duration ? a.currentTime / a.duration : 0));
      a.addEventListener("ended", () => { setState("idle"); setProgress(0); });
      audio.current = a;
    }
    if (state === "playing") {
      audio.current.pause();
      setState("paused");
      return;
    }
    setState("playing");
    audio.current.play().catch(() => setState("idle"));
  };

  const stop = () => {
    if (audio.current) { audio.current.pause(); audio.current.currentTime = 0; }
    setState("idle");
    setProgress(0);
  };

  const border = tone === "dark" ? "border-white/40 text-white" : "border-navy text-navy";
  return (
    <div className="not-prose my-6 flex flex-wrap items-center gap-3" data-narration>
      <button type="button" onClick={toggle} aria-pressed={state === "playing"} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${border}`}>
        <span aria-hidden="true">{state === "playing" ? "❚❚" : "▶"}</span>
        {state === "playing" ? "Pausar" : state === "paused" ? "Continuar" : label}
      </button>
      {state !== "idle" && (
        <>
          <span className="h-1 w-32 overflow-hidden rounded bg-line" aria-hidden="true"><span className="block h-full bg-navy" style={{ width: `${Math.round(progress * 100)}%` }} /></span>
          <button type="button" onClick={stop} className="text-sm underline">Parar</button>
        </>
      )}
      <span className="text-xs text-muted">Narração com voz sintética</span>
    </div>
  );
}
