"use client";
/* eslint-disable react-hooks/immutability -- o painel é lido a cada quadro pela cena 3D (estado mutável fora do React) */

import { useCallback, useEffect, useRef, useState } from "react";
import type { LedWork, WallItem } from "@/modules/visita/types";
import { Playlist, TRACK_SEC, TRACK_URL, makeShow } from "./led-show";

type LedItem = Extract<WallItem, { kind: "led" }>;

/** Painel de LED: coleção em cartaz, pausa e trilha. A música só começa por ação do visitante. */
export function useLed(led: LedItem | null) {
  const [show] = useState(makeShow);
  const [collection, setCollection] = useState(led?.initial ?? "");
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [playing, setPlaying] = useState(true);
  const [sound, setSound] = useState(false);
  /** outro áudio (narração, boas-vindas) está falando: a música espera */
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const muted = useRef(false);
  const request = useRef(0);

  const load = useCallback(
    async (slug: string) => {
      const id = ++request.current;
      setCollection(slug);
      setStatus("loading");
      try {
        const res = await fetch(`/api/v1/gallery/led?collection=${encodeURIComponent(slug)}`);
        if (!res.ok) throw new Error(String(res.status));
        const { data } = (await res.json()) as { data: LedWork[] };
        if (id !== request.current) return;
        show.id++;
        show.list = data.length ? new Playlist(data) : null;
        show.heading = data.length ? "" : "Em breve";
        // Recomeça no início de uma obra, sem perder o passo da música.
        show.t = Math.ceil(show.t / 8) * 8;
        if (show.audio) show.audio.currentTime = show.t % TRACK_SEC;
        setStatus("ok");
      } catch {
        if (id === request.current) setStatus("error");
      }
    },
    [show],
  );

  const initial = led?.initial;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- primeira carga da coleção da sala
    if (initial) void load(initial);
  }, [initial, load]);

  const on = sound && playing && !held && !hidden;
  useEffect(() => {
    show.playing = playing && !hidden;
    const a = show.audio;
    if (!a) return;
    if (!on) a.pause();
    else if (a.paused) {
      a.currentTime = show.t % TRACK_SEC;
      a.play().catch(() => setSound(false));
    }
  }, [on, playing, hidden, show]);

  useEffect(() => {
    const vis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      show.audio?.pause();
      show.audio = null;
    };
  }, [show]);

  /** Chamado dentro do clique: navegadores só liberam som a partir de um gesto. */
  const setMusic = useCallback(
    (want: boolean) => {
      muted.current = !want;
      if (want && !show.audio) {
        const a = new Audio(TRACK_URL);
        a.loop = true;
        a.preload = "auto";
        show.audio = a;
        a.play().catch(() => setSound(false));
      }
      setSound(want);
    },
    [show],
  );
  /** Abrir o painel ou escolher uma coleção liga a música, a não ser que o visitante já a tenha desligado. */
  const invite = useCallback(() => {
    if (!muted.current) setMusic(true);
  }, [setMusic]);

  return { show, collection, status, playing, sound, choose: load, setPlaying, setMusic, invite, hold: setHeld };
}
export type LedControls = ReturnType<typeof useLed>;
