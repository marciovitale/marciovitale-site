import { Suspense } from "react";
import { Container, Loading, PageHeader } from "@/components/ui/States";
import { OrderStatus } from "@/components/commerce/OrderStatus";

export const metadata = { title: "Acompanhar pedido", robots: { index: false } };

async function Status({ params }: { params: Promise<{ token: string }> }) {
  return <OrderStatus token={(await params).token} />;
}

export default function Page(props: { params: Promise<{ token: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Seu pedido" />
      <Suspense fallback={<Loading />}><Status {...props} /></Suspense>
    </Container>
  );
}
