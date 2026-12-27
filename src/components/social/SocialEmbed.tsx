"use client";
import { useEffect, useRef, useState } from "react";

/** Altura inicial até a rede informar a real (o Instagram informa). Abaixo de 352 px úteis o Spotify esconde a lista de faixas. */
const HEIGHT: Record<string, number> = { instagram: 560, linkedin: 560, spotify: 420 };

/** Incorporação oficial de uma rede. Só carrega quando chega perto da tela. */
export function SocialEmbed({ provider, src, title }: { provider: string; src: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(HEIGHT[provider]);

  useEffect(() => {
    if (provider !== "instagram") return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://www.instagram.com" || e.source !== ref.current?.contentWindow) return;
      try {
        const m = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        const h = Number(m?.details?.height);
        if (m?.type === "MEASURE" && h > 100 && h < 5000) setHeight(Math.ceil(h));
      } catch {
        // Mensagem que não é de medida.
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [provider]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      loading="lazy"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      style={provider === "youtube" ? undefined : { height }}
      className={`block w-full rounded-lg border border-line ${provider === "spotify" ? "bg-dark-canvas" : "bg-surface"} ${provider === "youtube" ? "aspect-video" : ""}`}
    />
  );
}
