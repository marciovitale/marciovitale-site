import Link from "next/link";
import { Container } from "@/components/ui/States";
import { PERSONAS, type Persona } from "@/modules/content/personas";
import { PersonaPortrait } from "./PersonaPortrait";

/** Abertura da página de uma habilidade, com o Vitale dela. */
export function PersonaHero({ persona, title, intro, children }: { persona: Persona; title: string; intro: string; children?: React.ReactNode }) {
  return (
    <header className="persona-hero persona-lit" data-persona={persona.key}>
      <Container className="persona-hero-grid">
        <div className="persona-hero-text depth" data-depth="-7">
          <h1 className="text-5xl md:text-7xl">{title}</h1>
          <p className="mt-5 max-w-xl text-lg text-dark-ink/85 md:text-xl">{intro}</p>
          {children}
        </div>
        <div className="persona-scene">
          <span className="persona-symbol depth" data-depth="-24" data-rise="0.16" aria-hidden />
          <div className="persona-figure depth" data-depth="16" data-rise="0.07"><PersonaPortrait persona={persona} priority /></div>
        </div>
      </Container>
    </header>
  );
}

/** Perfil profissional: as quatro versões lado a lado, na página Sobre. */
export function PersonaProfile({ title, intro }: { title: string; intro?: React.ReactNode }) {
  return (
    <header className="persona-profile persona-lit">
      <Container className="pt-14 md:pt-20">
        <h1 className="text-5xl md:text-7xl">{title}</h1>
        {intro && <div className="mt-5 max-w-3xl text-lg text-dark-ink/85 md:text-xl">{intro}</div>}
        <ul className="persona-lineup">
          {PERSONAS.map((p) => (
            <li key={p.key} data-persona={p.key}>
              <Link href={p.links[0].href} className="persona-card tilt">
                <PersonaPortrait persona={p} />
                <span className="persona-card-text glass">
                  <span className="block font-display text-xl md:text-2xl">{p.title}</span>
                  <span className="mt-1 hidden text-sm text-dark-ink/80 md:block">{p.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </header>
  );
}
