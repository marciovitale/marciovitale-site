import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("politica-de-vendas", "Política de vendas");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="politica-de-vendas" fallbackTitle="Política de vendas" eyebrow="Políticas" emptyText="A política de vendas, envio e devoluções está em revisão jurídica e fiscal. Enquanto isso, as obras ficam disponíveis apenas sob consulta." />
    </Suspense>
  );
}
