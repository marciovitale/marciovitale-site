import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { listPastEvents, listUpcomingEvents } from "@/modules/events/service";
import { EventCard } from "@/components/events/EventCard";

export const metadata = { title: "Agenda", description: "Exposições, shows, lançamentos e palestras de Marcio Vitale.", alternates: { canonical: "/eventos" } };

async function Lists() {
  const [up, past] = await Promise.all([listUpcomingEvents(), listPastEvents()]);
  return (
    <>
      <section aria-labelledby="proximos">
        <h2 id="proximos" className="mb-6 text-2xl text-navy">Próximos</h2>
        {up.length ? <div className="space-y-6">{up.map((e) => <EventCard key={e.id} ev={e} />)}</div> : <EmptyState title="Nenhum evento agendado no momento">Assine a newsletter para saber dos próximos.</EmptyState>}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="passados" className="mt-16">
          <h2 id="passados" className="mb-6 text-2xl text-navy">Realizados</h2>
          <div className="space-y-6 opacity-80">{past.map((e) => <EventCard key={e.id} ev={e} />)}</div>
        </section>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow="Agenda" title="Eventos" />
      <Suspense fallback={<Loading />}><Lists /></Suspense>
    </Container>
  );
}
