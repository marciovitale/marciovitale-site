import { Container, PageHeader } from "@/components/ui/States";
import { TokenPostForm } from "@/components/ui/TokenPostForm";

export const metadata = { title: "Confirmar inscrição", robots: { index: false } };

/** Ação por POST explícito: scanners de e-mail que abrem links não disparam a ação. */
export default function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Confirmar inscrição" intro="Clique abaixo para confirmar que deseja receber a newsletter." />
      <TokenPostForm action="/api/v1/newsletter/confirm" label="Confirmar inscrição" searchParams={searchParams} />
    </Container>
  );
}
