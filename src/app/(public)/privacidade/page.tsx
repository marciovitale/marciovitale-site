import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("privacidade", "Política de privacidade");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="privacidade" fallbackTitle="Política de privacidade" eyebrow="Políticas" emptyText="A política de privacidade está em revisão jurídica e será publicada antes do lançamento." />
    </Suspense>
  );
}
