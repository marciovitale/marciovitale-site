import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { PersonaProfile } from "@/components/persona/PersonaHero";
import { Container, Loading } from "@/components/ui/States";

export async function generateMetadata() {
  return cmsPageMetadata("sobre", "Sobre");
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <CmsPage slug="sobre" fallbackTitle="Sobre" header={(p) => <PersonaProfile {...p} />} emptyText="A biografia e a prática artística estão em revisão pelo autor." />
    </Suspense>
  );
}
