import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("termos", "Termos de uso");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="termos" fallbackTitle="Termos de uso" eyebrow="Políticas" emptyText="Os termos de uso estão em revisão jurídica." />
    </Suspense>
  );
}
