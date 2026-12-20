import { Suspense } from "react";
import { Container, Loading, PageHeader } from "@/components/ui/States";
import { OrderStatus } from "@/components/commerce/OrderStatus";

export const metadata = { title: "Pedido recebido", robots: { index: false } };

async function Status({ searchParams }: { searchParams: Promise<{ pedido?: string }> }) {
  const { pedido } = await searchParams;
  return <OrderStatus token={pedido ?? ""} />;
}

/** A página de retorno nunca confirma venda: mostra o estado verificado no servidor. */
export default function Page(props: { searchParams: Promise<{ pedido?: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Obrigado" intro="Estamos verificando o seu pagamento com o processador." />
      <Suspense fallback={<Loading />}><Status {...props} /></Suspense>
    </Container>
  );
}
