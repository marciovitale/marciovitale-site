"use client";

import type { HoloWork, LedCollection } from "@/modules/visita/types";
import Link from "next/link";
import { EFFECTS, TRACKS } from "./led-show";
import type { LedControls } from "./useLed";

export function LedPanel({ collections, led, onCinema, onClose }: { collections: LedCollection[]; led: LedControls; onCinema: () => void; onClose: () => void }) {
  const total = collections.reduce((m, c) => m + c.works, 0);
  const options = [...(collections.length > 1 ? [{ slug: "todas", title: "Todas as coleções", works: total }] : []), ...collections];
  return (
    <div className="gs-panel led" role="dialog" aria-modal="false" aria-labelledby="gs-p-t">
      <h2 id="gs-p-t">Painel de LED</h2>
      {options.length ? (
        <>
          <p className="gs-cap">Escolha a coleção. As obras passam em ordem aleatória.</p>
          <div className="gs-chips" role="group" aria-label="Coleção no painel">
            {options.map((c) => (
              <button key={c.slug} type="button" aria-pressed={led.collection === c.slug} onClick={() => (led.invite(), void led.choose(c.slug))}>
                {c.title} <small>{c.works}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>As coleções entram aqui assim que forem publicadas.</p>
      )}
      <p className="gs-cap" role="status">{led.status === "error" ? "Não foi possível carregar as obras. Escolha a coleção de novo." : ""}</p>
      <div className="gs-acts">
        <button type="button" aria-pressed={led.sound} onClick={() => led.setMusic(!led.sound)}>{led.sound ? "Desligar música" : "Ligar música"}</button>
        {led.sound && <button type="button" onClick={led.nextTrack}>Próxima música <small>{led.track + 1}/{TRACKS.length} · {TRACKS[led.track].title}</small></button>}
        <label className="gs-pick">
          Efeito
          <select value={led.effect ?? ""} onChange={(e) => led.setEffect(e.target.value === "" ? null : Number(e.target.value))}>
            <option value="">Todos, alternando</option>
            {EFFECTS.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => led.setPlaying(!led.playing)}>{led.playing ? "Pausar" : "Continuar"}</button>
        <button type="button" onClick={onCinema}>Tela cheia</button>
        <button type="button" className="sec" onClick={onClose} autoFocus>Voltar à sala</button>
      </div>
    </div>
  );
}

export function HoloPanel({ work, count, onNext }: { work: HoloWork; count: number; onNext: () => void }) {
  return (
    <>
      <h2 id="gs-p-t">{work.title}</h2>
      {work.caption && <p className="gs-cap">{work.caption}</p>}
      {work.text && <p className="gs-text">{work.text}</p>}
      {work.audio && <audio key={work.audio} controls src={work.audio} preload="none" aria-label={`Audiodescrição de ${work.title}`} />}
      <div className="gs-acts">
        {count > 1 && <button type="button" onClick={onNext}>Próxima obra</button>}
        {work.href && <Link href={work.href}>Ficha completa da obra</Link>}
      </div>
    </>
  );
}
