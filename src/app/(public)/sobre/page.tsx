import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("sobre", "Sobre");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="sobre" fallbackTitle="Sobre" eyebrow="Marcio Vitale" emptyText="A biografia e a prática artística estão em revisão pelo autor." />
    </Suspense>
  );
}
