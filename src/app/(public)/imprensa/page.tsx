import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("imprensa", "Imprensa");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="imprensa" fallbackTitle="Imprensa" eyebrow="Press kit" emptyText="Biografias, fotos licenciadas e releases autorizados serão disponibilizados aqui." />
    </Suspense>
  );
}
