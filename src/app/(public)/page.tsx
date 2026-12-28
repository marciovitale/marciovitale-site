import Link from "next/link";
import { Suspense } from "react";
import { PersonaStage } from "@/components/persona/PersonaStage";
import { EditorialCard } from "@/components/editorial/Cards";
import { Container, Loading } from "@/components/ui/States";
import { listPublished } from "@/modules/content/queries";
import { listPublicArtworks } from "@/modules/art/queries";
import { listUpcomingEvents } from "@/modules/events/service";
import { ArtworkCard } from "@/components/art/ArtworkCard";
import { EventCard } from "@/components/events/EventCard";
import { NewsletterForm } from "@/components/editorial/NewsletterForm";

async function FeaturedArt() {
  const arts = await listPublicArtworks();
  if (arts.length === 0) return null;
  const featured = arts.slice(0, 3);
  return (
    <section aria-labelledby="obra-em-foco" className="py-20">
      <Container>
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 id="obra-em-foco" className="text-3xl text-navy md:text-4xl">Obras em foco</h2>
          <Link href="/galeria" className="text-navy underline underline-offset-4">Ver galeria</Link>
        </div>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((a) => <ArtworkCard key={a.id} art={a} />)}
        </div>
      </Container>
    </section>
  );
}

async function Latest() {
  const items = await listPublished({ limit: 6 });
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="recentes" className="py-20">
      <Container>
        <h2 id="recentes" className="mb-10 text-3xl text-navy md:text-4xl">Publicações recentes</h2>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => <EditorialCard key={i.id} item={i} />)}
        </div>
      </Container>
    </section>
  );
}

async function Agenda() {
  const events = (await listUpcomingEvents()).slice(0, 3);
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="agenda" className="py-20">
      <Container>
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 id="agenda" className="text-3xl text-navy md:text-4xl">Próximos eventos</h2>
          <Link href="/eventos" className="text-navy underline underline-offset-4">Agenda completa</Link>
        </div>
        <div className="space-y-6">{events.map((e) => <EventCard key={e.id} ev={e} />)}</div>
      </Container>
    </section>
  );
}

/** Destinos que não são uma das quatro habilidades da abertura. */
const MORE = [
  { href: "/galeria", title: "Galeria", text: "O acervo completo, por coleção, técnica e ano." },
  { href: "/visita", title: "Galeria virtual", text: "Caminhe pelos pavimentos e veja as obras na parede." },
  { href: "/autor-escritor", title: "Autor & Escritor", text: "Livros, artigos e ensaios sobre ideias, organizações, criatividade e transformação." },
  { href: "/mural", title: "Mural", text: "Letras, canções e poesias, penduradas uma a uma." },
  { href: "/revista", title: "Revista [IA]GORA?", text: "A newsletter em páginas de revista, para folhear." },
  { href: "/nas-redes", title: "Nas Redes", text: "Publicações e canais oficiais em um só lugar." },
];

export default function Home() {
  return (
    <div className="-mb-24">
      <PersonaStage>
        <h1 className="text-6xl leading-[0.95] sm:text-7xl lg:text-8xl xl:text-9xl">Marcio Vitale</h1>
        <p className="mt-4 max-w-lg font-display text-xl text-dark-ink/85 lg:text-2xl">
          Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/visita" className="rounded-full bg-navy px-6 py-3 font-semibold text-white">Entrar na galeria virtual</Link>
          <Link href="/galeria" className="underline underline-offset-4">Acervo completo</Link>
        </div>
      </PersonaStage>

      <section id="universo" aria-labelledby="universo-titulo" className="scroll-mt-20 border-t border-line py-20">
        <Container className="grid gap-12 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/vitale/autor.webp" alt="Retrato em preto e branco de Marcio Vitale, de óculos pretos" width={800} height={1200} loading="lazy" className="author-photo drift" />
            <h2 id="universo-titulo" className="text-3xl md:text-4xl">Um só autor</h2>
            <p className="mt-5 text-lg text-ink/80">
              Sou artista independente, ilustrador, desenhista, compositor, guitarrista, autor e profissional de design, produto e liderança. Este é o espaço em que minhas diferentes linguagens se encontram: das linhas de um desenho à construção de uma ideia, de uma composição musical à reflexão sobre o mundo.
            </p>
            <p className="mt-6"><Link href="/sobre" className="underline underline-offset-4">Ler o perfil completo</Link></p>
          </div>
          <ul className="grid content-start gap-x-10 lg:self-end sm:grid-cols-2 lg:col-span-7">
            {MORE.map((m) => (
              <li key={m.href} className="border-t border-line">
                <Link href={m.href} className="group block py-5">
                  <span className="font-display text-2xl group-hover:underline">{m.title}</span>
                  <span className="mt-1 block text-ink/75">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Suspense fallback={<Container><Loading /></Container>}>
        <FeaturedArt />
      </Suspense>
      <Suspense fallback={null}>
        <Latest />
      </Suspense>
      <Suspense fallback={null}>
        <Agenda />
      </Suspense>

      <section aria-labelledby="newsletter-home" className="py-20">
        <Container>
          <div className="drift grid gap-8 rounded-2xl border border-line bg-surface p-6 md:grid-cols-2 md:p-14">
          <div>
            <h2 id="newsletter-home" className="text-3xl text-navy">Newsletter</h2>
            <p className="mt-3 text-ink/75">Novas obras, músicas, textos e eventos. Sem excesso, e você escolhe os temas.</p>
          </div>
          <NewsletterForm showTopics />
          </div>
        </Container>
      </section>
    </div>
  );
}
