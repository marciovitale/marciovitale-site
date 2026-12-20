"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const speechSupported = () => "speechSynthesis" in window;

type Props = {
  /** Texto lido pela voz do navegador quando ainda não há áudio gravado. */
  text: string;
  /** Áudio gerado (ElevenLabs), quando existir. */
  audioUrl?: string | null;
  label?: string;
  tone?: "light" | "dark";
};

/**
 * Botão "Ouvir" de qualquer texto do site. Usa o áudio narrado quando existe;
 * senão, a síntese de voz do próprio navegador em português (sem custo, sem rede).
 */
export function NarrationPlayer({ text, audioUrl, label = "Ouvir este texto", tone = "light" }: Props) {
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [progress, setProgress] = useState(0);
  const canSpeak = useSyncExternalStore(noop, speechSupported, () => false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audio.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  if (!audioUrl && !canSpeak) return null;

  const toggle = () => {
    if (audioUrl) {
      if (!audio.current) {
        const a = new Audio(audioUrl);
        a.addEventListener("timeupdate", () => setProgress(a.duration ? a.currentTime / a.duration : 0));
        a.addEventListener("ended", () => { setState("idle"); setProgress(0); });
        audio.current = a;
      }
      if (state === "playing") { audio.current.pause(); setState("paused"); }
      else { void audio.current.play(); setState("playing"); }
      return;
    }
    const synth = window.speechSynthesis;
    if (state === "playing") { synth.pause(); setState("paused"); return; }
    if (state === "paused") { synth.resume(); setState("playing"); return; }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "pt-BR";
    const pt = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith("pt-br")) ?? synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith("pt"));
    if (pt) u.voice = pt;
    u.rate = 0.95;
    u.onend = () => { setState("idle"); setProgress(0); };
    u.onboundary = (e) => setProgress(Math.min(1, e.charIndex / Math.max(1, text.length)));
    synth.speak(u);
    setState("playing");
  };

  const stop = () => {
    if (audio.current) { audio.current.pause(); audio.current.currentTime = 0; }
    else window.speechSynthesis.cancel();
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
      <span className="text-xs text-muted">{audioUrl ? "Narração com voz sintética" : "Leitura pela voz do seu navegador"}</span>
    </div>
  );
}
