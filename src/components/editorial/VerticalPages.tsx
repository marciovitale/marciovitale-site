import Link from "next/link";
import { notFound } from "next/navigation";
import { listPublished, getPublished } from "@/modules/content/queries";
import { verticalByKey, CONTENT_TYPE_LABEL, type ContentType, type VerticalKey } from "@/modules/content/verticals";
import { renderMarkdown, readingMinutes } from "@/lib/markdown";
import { absoluteUrl, formatDate } from "@/lib/site";
import { Breadcrumbs, Container, EmptyState, PageHeader } from "@/components/ui/States";
import { EditorialCard } from "@/components/editorial/Cards";
import { BookCover, BookFeature } from "@/components/editorial/Book";
import { bookCover } from "@/modules/content/books";
import { isMuralType } from "@/modules/mural/kinds";
import { publicPathFor } from "@/modules/content/paths";
import { contentNarrationText, verticalNarrationText } from "@/modules/narration/text";
import { Narration } from "@/components/narration/Narration";
import { ShareLinks } from "@/components/editorial/ShareLinks";
import { AlbumLyrics, MuralTeaser } from "@/components/mural/MuralLinks";
import { PersonaHero } from "@/components/persona/PersonaHero";
import { personaFor } from "@/modules/content/personas";
import { RelatedPages } from "@/components/editorial/CmsPage";

export async function VerticalIndex({ vertical, children }: { vertical: VerticalKey; children?: React.ReactNode }) {
  const v = verticalByKey(vertical)!;
  // Letras, canções e poesias ficam no mural; aqui entra o convite para ele.
  const published = await listPublished({ vertical });
  const items = published.filter((i) => !isMuralType(i.type) && i.type !== "book");
  const books = published.filter((i) => i.type === "book");
  const persona = personaFor(vertical);
  const body = (
    <>
      <RelatedPages section={vertical} title="Sobre esta seção" />
      {(vertical === "musica-composicao" || vertical === "pensamentos-poesias") && <MuralTeaser />}
      {books.map((b) => <BookFeature key={b.id} book={b} />)}
      {children}
      {items.length > 0 ? (
        <section aria-label="Publicações" className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {items.map((i) => <EditorialCard key={i.id} item={i} />)}
        </section>
      ) : (
        !children && published.length === 0 && <EmptyState title="Em breve">Os primeiros conteúdos desta seção estão sendo preparados.</EmptyState>
      )}
    </>
  );
  if (persona) {
    return (
      <>
        <PersonaHero persona={persona} title={v.title} intro={v.description}>
          <Narration text={verticalNarrationText(v)} label="Ouvir a apresentação" tone="dark" />
        </PersonaHero>
        <Container className="py-14 md:py-20">{body}</Container>
      </>
    );
  }
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow={v.code} title={v.title} intro={v.description} />
      <Narration text={verticalNarrationText(v)} label="Ouvir a apresentação" />
      {body}
    </Container>
  );
}

export async function ContentDetail({ vertical, slug }: { vertical: VerticalKey; slug: string }) {
  const v = verticalByKey(vertical)!;
  const c = await getPublished(vertical, slug);
  if (!c) notFound();
  const isBook = c.type === "book";
  const cover = isBook ? bookCover(c.meta) : null;
  const related = (await listPublished({ vertical, limit: 12 })).filter((r) => r.id !== c.id && !isMuralType(r.type)).slice(0, 3);
  const meta = c.meta as { externalUrl?: string; externalLabel?: string; embedUrl?: string };
  return (
    <Container className="py-12 md:py-20">
      <Breadcrumbs items={[{ href: v.path, label: v.title }, { label: c.title }]} />
      <article className={cover ? "mx-auto grid max-w-5xl gap-10 md:grid-cols-[minmax(0,20rem)_1fr] md:gap-14" : "mx-auto max-w-3xl"}>
        {cover && <div className="mx-auto w-full max-w-64 self-start md:sticky md:top-28 md:max-w-none"><BookCover src={cover} title={c.title} /></div>}
        <div className="min-w-0">
        <header className="mb-10">
          <p className="text-xs uppercase tracking-widest text-muted">
            {CONTENT_TYPE_LABEL[c.type as ContentType]}
            {!isBook && c.publishedAt && <> · <time dateTime={new Date(c.publishedAt).toISOString()}>{formatDate(c.publishedAt)}</time></>}
            {!isBook && <> · {readingMinutes(c.bodyMd)} min de leitura</>}
          </p>
          <h1 className="mt-3 text-4xl text-navy md:text-5xl">{c.title}</h1>
          {c.summary && <p className="mt-4 text-xl text-ink/75">{c.summary}</p>}
          <p className="mt-4 text-sm text-muted">Por Marcio Vitale</p>
        </header>
        <Narration text={contentNarrationText(c)} label="Ouvir este texto" />
        <div className="prose-mv text-lg" dangerouslySetInnerHTML={{ __html: renderMarkdown(c.bodyMd) }} />
        {c.type === "music" && <AlbumLyrics album={c.slug} />}
        {meta.externalUrl?.startsWith("https://") && (
          <p className="mt-8"><a href={meta.externalUrl} rel="noopener noreferrer" className="rounded border border-navy px-4 py-2 text-navy">{meta.externalLabel ?? "Abrir na plataforma"} ↗</a></p>
        )}
        {c.tags.length > 0 && (
          <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
            {c.tags.map((t) => <li key={t} className="rounded-full border border-line px-3 py-1 text-sm text-muted">{t}</li>)}
          </ul>
        )}
        <ShareLinks title={c.title} url={absoluteUrl(publicPathFor(c))} className="mt-10 border-t border-line pt-6" />
        </div>
      </article>
      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="mx-auto mt-20 max-w-5xl">
          <h2 id="relacionados" className="mb-6 text-2xl text-navy">Leia também</h2>
          <div className="grid gap-8 md:grid-cols-3">{related.map((r) => <EditorialCard key={r.id} item={r} />)}</div>
        </section>
      )}
      <p className="mt-16 text-center"><Link href={v.path} className="text-navy underline">← {v.title}</Link></p>
    </Container>
  );
}

const absoluteCover = (u: string) => (u.startsWith("/") ? absoluteUrl(u) : u);

export async function contentMetadata(vertical: VerticalKey, slug: string) {
  const c = await getPublished(vertical, slug);
  if (!c) return { title: "Não encontrado" };
  const path = publicPathFor(c);
  const cover = c.type === "book" ? bookCover(c.meta) : null;
  return {
    title: c.seoTitle ?? c.title,
    description: c.seoDescription ?? c.summary ?? undefined,
    alternates: { canonical: path },
    openGraph: { type: "article", title: c.title, description: c.summary ?? undefined, url: path, publishedTime: c.publishedAt ? new Date(c.publishedAt).toISOString() : undefined, ...(cover ? { images: [{ url: absoluteCover(cover) }] } : {}) },
  };
}
