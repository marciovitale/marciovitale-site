import { Container, PageHeader } from "@/components/ui/States";
import { TokenPostForm } from "@/components/ui/TokenPostForm";

export const metadata = { title: "Cancelar presença", robots: { index: false } };

/** Ação por POST explícito: scanners de e-mail que abrem links não disparam a ação. */
export default function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Cancelar presença" intro="Se não puder comparecer, cancele para liberar a vaga para outra pessoa." />
      <TokenPostForm action="/api/v1/events/rsvp/cancel" label="Confirmar cancelamento" searchParams={searchParams} />
    </Container>
  );
}
