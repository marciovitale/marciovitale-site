import Link from "next/link";
import { VERTICALS } from "@/modules/content/verticals";
import { MobileNav } from "./MobileNav";

// Rótulos curtos só para o menu horizontal; o título completo fica no title/aria e nas páginas.
const SHORT: Record<string, string> = {
  "design-ilustracao": "Design",
  "musica-composicao": "Música",
  "autor-escritor": "Escrita",
  "pensamentos-poesias": "Pensamentos",
  "gestao-lideranca": "Liderança",
  "nas-redes": "Redes",
};

/**
 * Cabeçalho. Wordmark tipográfico provisório: será substituído pelo SVG oficial
 * "MV LOGO WIREFRAME NAVY BLUE.svg" em public/brand/ quando importado (sem redesenhar o logo).
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <a href="#conteudo" className="skip-link">Pular para o conteúdo</a>
      <div className="mx-auto flex max-w-site items-center justify-between gap-6 px-5 py-4 md:px-10">
        <Link href="/" className="whitespace-nowrap font-display text-2xl text-navy" aria-label="Marcio Vitale — página inicial">
          Marcio Vitale
        </Link>
        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-5 whitespace-nowrap text-[0.95rem] xl:gap-7">
            {VERTICALS.map((v) => (
              <li key={v.key}>
                <Link href={v.path} title={v.title} className="text-ink/80 hover:text-navy">{SHORT[v.key] ?? v.title}</Link>
              </li>
            ))}
            <li><Link href="/galeria" className="font-medium text-navy">Galeria</Link></li>
            <li><Link href="/eventos" className="text-ink/80 hover:text-navy">Agenda</Link></li>
            <li>
              <Link href="/busca" className="text-ink/80 hover:text-navy" aria-label="Buscar">
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              </Link>
            </li>
          </ul>
        </nav>
        <MobileNav />
      </div>
    </header>
  );
}
