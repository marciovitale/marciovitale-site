import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("acessibilidade", "Acessibilidade");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="acessibilidade" fallbackTitle="Acessibilidade" eyebrow="Compromisso" emptyText="Este site busca atender às diretrizes WCAG 2.2 nível AA. Se encontrar alguma barreira, escreva pela página de contato." />
    </Suspense>
  );
}
