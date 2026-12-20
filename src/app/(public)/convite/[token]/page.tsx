import Link from "next/link";
import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { inviteByToken } from "@/modules/events/service";
import { RsvpForm } from "@/components/events/RsvpForm";

export const metadata = { title: "Convite", robots: { index: false } };

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await inviteByToken(token.slice(0, 100));
  if (!inv || !inv.valid) return <EmptyState title="Convite indisponível">Este convite expirou, foi revogado ou não existe.</EmptyState>;
  return (
    <>
      <PageHeader eyebrow="Convite" title={inv.title} intro={<>Convite para {inv.label}. <Link href={`/eventos/${inv.slug}`} className="underline">Ver detalhes do evento</Link>.</>} />
      <div className="max-w-xl"><RsvpForm slug={inv.slug} guestLimit={inv.guestLimit} inviteToken={token} /></div>
    </>
  );
}

export default function Page(props: { params: Promise<{ token: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <Suspense fallback={<Loading />}><Invite {...props} /></Suspense>
    </Container>
  );
}
