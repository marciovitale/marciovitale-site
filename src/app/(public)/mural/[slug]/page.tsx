import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShareLinks } from "@/components/editorial/ShareLinks";
import { MuralText } from "@/components/mural/MuralText";
import { Narration } from "@/components/narration/Narration";
import { Container, Loading } from "@/components/ui/States";
import { absoluteUrl } from "@/lib/site";
import { CONTENT_TYPE_LABEL } from "@/modules/content/verticals";
import { listMural } from "@/modules/mural/queries";
import { excerpt } from "@/modules/mural/text";
import { contentNarrationText } from "@/modules/narration/text";
import "@/components/mural/mural.css";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = (await listMural()).find((i) => i.slug === slug);
  if (!item) return { title: "Não encontrado" };
  const description = item.summary ?? excerpt(item.bodyMd, 3, 3).stanzas.flat().map((l) => l.trim()).join(" / ");
  return { title: item.title, description, alternates: { canonical: `/mural/${slug}` }, openGraph: { type: "article", title: item.title, description, url: `/mural/${slug}` } };
}

async function Sheet({ params }: Props) {
  const { slug } = await params;
  const all = await listMural();
  const at = all.findIndex((i) => i.slug === slug);
  if (at < 0) notFound();
  const item = all[at];
  const prev = all[at - 1];
  const next = all[at + 1];
  return (
    <>
      <div className="mural-hang">
        <article className="mural-sheet mural-page" data-kind={item.type}>
          <div className="mural-staff" aria-hidden />
          <h1 className="text-4xl leading-tight md:text-5xl">{item.title}</h1>
          <p className="mt-3 text-[#4a4a55]">
            {CONTENT_TYPE_LABEL[item.type]}{item.album && <> do álbum <Link href={`/musica-composicao/${item.album.slug}`} className="underline">{item.album.title}</Link></>}{item.writtenAt && <>, {item.writtenAt}</>}
          </p>
          {item.summary && <p className="mt-5 text-lg">{item.summary}</p>}
          <div className="mt-6 flex flex-col gap-4">
            {item.embedUrl ? (
              <details className="mural-player">
                <summary>Ouvir a gravação</summary>
                <iframe title={`Player do Spotify: ${item.title}`} src={`${item.embedUrl}?utm_source=generator&theme=0`} height="152" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
              </details>
            ) : (
              item.listenUrl && <p><a href={item.listenUrl} rel="noopener noreferrer" target="_blank" className="inline-block rounded bg-navy px-4 py-2 font-medium text-white">Ouvir a gravação</a></p>
            )}
            <Narration text={contentNarrationText(item)} label="Ouvir a leitura do texto" />
          </div>
          <div className="mt-8"><MuralText body={item.bodyMd} /></div>
          <p className="mt-10 font-medium">{item.credits ?? "Marcio Vitale"}</p>
          {item.tags.length > 0 && <p className="mt-1 text-sm text-[#4a4a55]">Temas: {item.tags.join(", ")}</p>}
          <ShareLinks title={item.title} url={absoluteUrl(`/mural/${item.slug}`)} className="mt-8 border-t border-black/20 pt-5" />
        </article>
      </div>
      <nav aria-label="Outros textos do mural" className="mx-auto mt-14 flex max-w-[46rem] flex-wrap items-start justify-between gap-6">
        {prev && <Link href={`/mural/${prev.slug}`} className="max-w-[45%]"><span className="block text-sm opacity-75">Anterior</span><span className="font-display text-xl underline underline-offset-4">{prev.title}</span></Link>}
        {next && <Link href={`/mural/${next.slug}`} className="ml-auto max-w-[45%] text-right"><span className="block text-sm opacity-75">Próximo</span><span className="font-display text-xl underline underline-offset-4">{next.title}</span></Link>}
      </nav>
    </>
  );
}

export default function Page(props: Props) {
  return (
    <div className="mural-wall dark-surface -mb-24">
      <Container className="pb-28 pt-10">
        <p className="mb-8"><Link href="/mural" className="underline underline-offset-4">Voltar ao mural</Link></p>
        <Suspense fallback={<Loading />}><Sheet {...props} /></Suspense>
      </Container>
    </div>
  );
}
