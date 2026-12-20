import { Suspense } from "react";
import { CmsPage, cmsPageMetadata } from "@/components/editorial/CmsPage";
import { Container, Loading } from "@/components/ui/States";
import { SLUG_RE } from "@/lib/slug";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ slug: string }> };

/** Qualquer página institucional publicada no CMS (tipo Página) fica em /<slug>, ex.: /pratica-artistica. */
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return { title: "Não encontrado" };
  return cmsPageMetadata(slug, "Não encontrado");
}

async function PageBody({ params }: Props) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  return <CmsPage slug={slug} fallbackTitle="" eyebrow="Marcio Vitale" required />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <PageBody {...props} />
    </Suspense>
  );
}
