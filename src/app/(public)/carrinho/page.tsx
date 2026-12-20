import { cookies } from "next/headers";
import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { cartLines, findCart } from "@/modules/commerce/service";
import { CartView } from "@/components/commerce/CartView";
import { CART_COOKIE } from "@/modules/commerce/cookies";
import { config } from "@/lib/config";

export const metadata = { title: "Carrinho", robots: { index: false } };

async function Cart() {
  const jar = await cookies();
  const cart = await findCart(jar.get(CART_COOKIE)?.value);
  const lines = cart ? await cartLines(cart.id) : [];
  if (lines.length === 0) return <EmptyState title="Seu carrinho está vazio" action={{ href: "/galeria", label: "Visitar a galeria" }} />;
  return <CartView lines={lines} checkoutEnabled={config().stripeConfigured} />;
}

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Carrinho" />
      <Suspense fallback={<Loading />}><Cart /></Suspense>
    </Container>
  );
}
