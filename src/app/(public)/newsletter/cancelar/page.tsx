import { Container, PageHeader } from "@/components/ui/States";
import { TokenPostForm } from "@/components/ui/TokenPostForm";

export const metadata = { title: "Cancelar inscrição", robots: { index: false } };

/** Ação por POST explícito: scanners de e-mail que abrem links não disparam a ação. */
export default function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Cancelar inscrição" intro="Você deixará de receber a newsletter. Mensagens transacionais (pedidos, eventos) não são afetadas." />
      <TokenPostForm action="/api/v1/newsletter/unsubscribe" label="Cancelar inscrição" searchParams={searchParams} />
    </Container>
  );
}
