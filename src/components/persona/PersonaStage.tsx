"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { PERSONAS } from "@/modules/content/personas";
import { PersonaPortrait } from "./PersonaPortrait";

/** Abertura da home: escolher a habilidade troca o Vitale em cena e a cor da luz. */
export function PersonaStage({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent) {
    const last = PERSONAS.length - 1;
    const next = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active === 0 ? last : active - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <section className="persona-stage persona-lit" data-persona={PERSONAS[active].key} aria-label="Marcio Vitale">
      <div className="persona-stage-grid">
        <div className="persona-scene">
          <span className="persona-symbol depth" data-depth="-24" data-rise="0.16" aria-hidden />
          <div className="persona-figure depth" data-depth="16" data-rise="0.07">
            {PERSONAS.map((p, i) => (
              <PersonaPortrait key={p.key} persona={p} hidden={i !== active} priority={i === 0} />
            ))}
          </div>
        </div>
        <div className="persona-intro depth" data-depth="-9" data-rise="0.1">{children}</div>
        <div className="persona-tabs" role="tablist" aria-label="Habilidades" onKeyDown={onKeyDown}>
          {PERSONAS.map((p, i) => (
            <button
              key={p.key}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`habilidade-${p.key}`}
              aria-selected={i === active}
              aria-controls={`painel-${p.key}`}
              tabIndex={i === active ? 0 : -1}
              data-persona={p.key}
              className="persona-tab"
              onClick={() => setActive(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.face} alt="" width={192} height={192} />
              <span>{p.title}</span>
            </button>
          ))}
        </div>
        <div className="persona-panels">
          {PERSONAS.map((p, i) => (
            <div key={p.key} role="tabpanel" id={`painel-${p.key}`} aria-labelledby={`habilidade-${p.key}`} inert={i !== active} data-on={i === active} className="persona-panel glass">
              <h2 className="text-2xl md:text-3xl">{p.title}</h2>
              <p className="mt-2 text-dark-ink/80">{p.description}</p>
              <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={p.links[0].href} className="persona-button">{p.links[0].label}</Link>
                <Link href={p.links[1].href} className="underline underline-offset-4">{p.links[1].label}</Link>
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
