import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ShareLinks } from "@/components/editorial/ShareLinks";
import { MagazineReader } from "@/components/revista/MagazineReader";
import { issueDate } from "@/components/revista/MagazineShelf";
import { Breadcrumbs, Container, Loading } from "@/components/ui/States";
import { absoluteUrl } from "@/lib/site";
import { listEditions } from "@/modules/revista/queries";
import { MAGAZINE } from "@/modules/revista/types";

type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => (await listEditions()).find((e) => e.slug === slug);

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const e = await find(slug);
  if (!e) return { title: "Não encontrado" };
  return {
    title: e.kind === "artigo" ? e.title : `${e.title} | Revista ${MAGAZINE}`,
    description: e.dek ?? undefined,
    // O texto saiu primeiro na plataforma de origem: os buscadores recebem o original como referência.
    alternates: { canonical: e.source?.url ?? `/revista/${e.slug}` },
    openGraph: { type: "article", title: e.title, description: e.dek ?? undefined, url: `/revista/${e.slug}`, images: e.cover ? [e.cover.url] : undefined, publishedTime: e.date ?? undefined },
  };
}

async function Issue({ params }: Props) {
  const e = await find((await params).slug);
  if (!e) notFound();
  return (
    <Container className="py-10 md:py-14">
      <Breadcrumbs items={[{ href: "/revista", label: `Revista ${MAGAZINE}` }, { label: e.title }]} />
      <h1 className="mb-6 text-3xl text-navy md:text-4xl">{e.title}</h1>
      <MagazineReader edition={e} dateLabel={issueDate(e)} />
      <details className="mt-10 border-t border-line pt-6">
        <summary className="cursor-pointer text-lg text-navy underline underline-offset-4">Ler em texto corrido</summary>
        <article className="prose-mv mt-6 text-lg [overflow-wrap:anywhere]" dangerouslySetInnerHTML={{ __html: e.html }} />
      </details>
      {e.source && <p className="mt-8"><a href={e.source.url} target="_blank" rel="noopener noreferrer" className="text-navy underline underline-offset-4">Ver a publicação original em {e.source.label} ↗</a></p>}
      <ShareLinks title={e.title} url={absoluteUrl(`/revista/${e.slug}`)} className="mt-8 border-t border-line pt-6" />
    </Container>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<Container className="py-24"><Loading /></Container>}><Issue {...props} /></Suspense>;
}
