import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs, Container, Loading } from "@/components/ui/States";
import { getPublicEvent } from "@/modules/events/service";
import { RsvpForm } from "@/components/events/RsvpForm";
import { renderMarkdown } from "@/lib/markdown";
import { formatDate } from "@/lib/site";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ convite?: string }> };

export async function generateMetadata({ params }: Props) {
  const e = await getPublicEvent((await params).slug);
  return e ? { title: e.title, description: e.summary ?? undefined, alternates: { canonical: `/eventos/${e.slug}` }, openGraph: e.coverUrl ? { images: [{ url: e.coverUrl, alt: e.coverAlt ?? e.title }] } : undefined } : { title: "Evento não encontrado" };
}

// Página dinâmica (searchParams): comparar com o relógio no request é intencional.
function hasEnded(end: Date) {
  return end.getTime() < Date.now();
}

async function EventDetail({ params, searchParams }: Props) {
  const [{ slug }, { convite }] = await Promise.all([params, searchParams]);
  const e = await getPublicEvent(slug);
  if (!e) notFound();
  const end = e.endAt ?? e.startAt;
  const isPast = hasEnded(end);
  const where = [e.venueName, e.addressPublic].filter(Boolean).join(" — ");
  return (
    <Container className="py-12 md:py-20">
      <Breadcrumbs items={[{ href: "/eventos", label: "Agenda" }, { label: e.title }]} />
      <div className="grid gap-12 lg:grid-cols-12">
        <article className="lg:col-span-7">
          {e.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={e.coverUrl} alt={e.coverAlt ?? ""} className="mb-8 w-full border border-line object-contain" />
          )}
          {e.status === "cancelled" && <p className="mb-4 rounded bg-red-50 px-4 py-2 text-red-800">Este evento foi cancelado.</p>}
          <h1 className="text-4xl text-navy md:text-5xl">{e.title}</h1>
          {e.summary && <p className="mt-4 text-xl text-ink/80">{e.summary}</p>}
          <dl className="mt-8 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">Quando</dt><dd>{formatDate(e.startAt, { dateStyle: "full", timeStyle: "short", timeZone: e.timezone })}</dd></div>
            <div><dt className="text-muted">Formato</dt><dd className="capitalize">{e.modality}</dd></div>
            {where && <div><dt className="text-muted">Onde</dt><dd>{where}</dd></div>}
            {e.accessibility && <div><dt className="text-muted">Acessibilidade</dt><dd>{e.accessibility}</dd></div>}
          </dl>
          {e.bodyMd && <div className="prose-mv mt-10 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(e.bodyMd) }} />}
        </article>
        <aside className="lg:col-span-5">
          {e.status === "published" && !isPast && e.rsvpEnabled ? (
            e.inviteOnly && !convite ? (
              <p className="rounded border border-line bg-surface p-5">Evento para convidados. Use o link do seu convite para confirmar presença.</p>
            ) : (
              <RsvpForm slug={e.slug} guestLimit={e.guestLimit} inviteToken={convite} />
            )
          ) : (
            isPast && <p className="rounded border border-line bg-surface p-5 text-muted">Evento realizado.</p>
          )}
        </aside>
      </div>
    </Container>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <EventDetail {...props} />
    </Suspense>
  );
}
