import Link from "next/link";
import { Suspense } from "react";
import { VERTICALS } from "@/modules/content/verticals";
import { VerticalCard, EditorialCard } from "@/components/editorial/Cards";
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

export default function Home() {
  return (
    <>
      <section className="border-b border-line">
        <Container className="grid gap-10 py-20 md:py-32 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <p className="mb-6 text-sm uppercase tracking-[0.25em] text-muted">Creative &amp; Knowledge Hub</p>
            <h1 className="text-5xl leading-[1.05] text-navy md:text-7xl lg:text-8xl">Marcio Vitale</h1>
            <p className="mt-8 max-w-2xl font-display text-2xl text-ink/85 md:text-3xl">
              Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a href="#universo" className="rounded bg-navy px-6 py-3 font-medium text-white">Explore meu universo</a>
              <Link href="/visita" className="rounded border border-navy px-6 py-3 font-medium text-navy">Entrar na galeria virtual</Link>
              <Link href="/galeria" className="rounded px-6 py-3 font-medium text-navy underline underline-offset-4">Acervo completo</Link>
            </div>
          </div>
          <div className="self-end lg:col-span-4">
            <p className="text-lg text-ink/80">
              Sou artista independente, ilustrador, desenhista, compositor, guitarrista, autor e profissional de design, produto e liderança. Este é o espaço em que minhas diferentes linguagens se encontram: das linhas de um desenho à construção de uma ideia, de uma composição musical à reflexão sobre o mundo.
            </p>
          </div>
        </Container>
      </section>

      <section id="universo" aria-labelledby="universo-titulo" className="scroll-mt-20 py-20">
        <Container>
          <h2 id="universo-titulo" className="mb-10 text-3xl text-navy md:text-4xl">Universo</h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {VERTICALS.map((v, i) => (
              <li key={v.key}><VerticalCard index={i} code={v.code} title={v.title} description={v.description} href={v.path} /></li>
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
        <Container className="grid gap-8 rounded-sm border border-line bg-surface p-8 md:grid-cols-2 md:p-14">
          <div>
            <h2 id="newsletter-home" className="text-3xl text-navy">Newsletter</h2>
            <p className="mt-3 text-ink/75">Novas obras, músicas, textos e eventos. Sem excesso, e você escolhe os temas.</p>
          </div>
          <NewsletterForm showTopics />
        </Container>
      </section>
    </>
  );
}
