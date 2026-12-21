import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs, Container, EmptyState, Loading } from "@/components/ui/States";
import { getPublicCollection, resolveCollectionRedirect } from "@/modules/art/queries";
import { ArtworkCard } from "@/components/art/ArtworkCard";
import { FlipbookViewer } from "@/components/art/FlipbookViewer";
import { renderMarkdown } from "@/lib/markdown";
import { Narration } from "@/components/narration/Narration";
import { speechFromMarkdown } from "@/modules/narration/text";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const c = await getPublicCollection(slug);
  if (!c) {
    const current = await resolveCollectionRedirect(slug);
    if (current) permanentRedirect(`/galeria/colecoes/${current}`);
  }
  return c ? { title: c.title, description: c.summary ?? undefined, alternates: { canonical: `/galeria/colecoes/${c.slug}` } } : { title: "Coleção não encontrada" };
}

async function Collection({ params }: Props) {
  const { slug } = await params;
  const c = await getPublicCollection(slug);
  if (!c) {
    const current = await resolveCollectionRedirect(slug);
    if (current) permanentRedirect(`/galeria/colecoes/${current}`);
    notFound();
  }
  const pages = c.artworks.flatMap((a) => {
    const img = a.images.find((i) => i.role === "front") ?? a.images[0];
    return img ? [{ url: img.url, alt: img.alt, caption: a.title }] : [];
  });
  const nuclei = [...new Set(c.artworks.map((a) => a.nucleus).filter(Boolean))] as string[];
  return (
    <Container className="py-12 md:py-20">
      <Breadcrumbs items={[{ href: "/galeria", label: "Galeria" }, { label: c.title }]} />
      <header className="mb-12 max-w-3xl">
        <p className="mb-3 text-sm uppercase tracking-[0.2em] text-muted">
          Coleção · <span className="font-mono normal-case tracking-normal">{c.code}</span> · {c.artworks.length} {c.artworks.length === 1 ? "obra" : "obras"}
        </p>
        <h1 className="text-4xl text-navy md:text-6xl">{c.title}</h1>
        {c.summary && <p className="mt-5 text-xl text-ink/80">{c.summary}</p>}
      </header>
      {(c.bodyMd || c.curatorialNote) && <Narration text={[`${c.title}.`, c.bodyMd ? speechFromMarkdown(c.bodyMd) : null, c.curatorialNote].filter(Boolean).join("\n\n")} label="Ouvir sobre a coleção" />}
      {c.bodyMd && <div className="prose-mv mb-6 text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(c.bodyMd) }} />}
      {c.curatorialNote && <p className="mb-12 max-w-3xl border-l-2 border-accent pl-4 text-sm text-muted">{c.curatorialNote}</p>}
      {pages.length > 0 && <div className="mb-16"><FlipbookViewer pages={pages} title={c.title} /></div>}
      {c.artworks.length === 0 ? (
        <EmptyState title="Obras em revisão">As obras desta coleção estão em catalogação.</EmptyState>
      ) : nuclei.length > 0 ? (
        nuclei.map((n) => (
          <section key={n} aria-labelledby={`n-${n}`} className="mb-16">
            <h2 id={`n-${n}`} className="mb-8 text-2xl text-navy">{n}</h2>
            <div className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{c.artworks.filter((a) => a.nucleus === n).map((a) => <ArtworkCard key={a.id} art={a} />)}</div>
          </section>
        ))
      ) : (
        <div className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{c.artworks.map((a) => <ArtworkCard key={a.id} art={a} />)}</div>
      )}
    </Container>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <Collection {...props} />
    </Suspense>
  );
}
