import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublished, listPublishedPages, pagePlacement } from "@/modules/content/queries";
import { renderMarkdown } from "@/lib/markdown";
import { contentNarrationText, summaryIsRepeated } from "@/modules/narration/text";
import { Narration } from "@/components/narration/Narration";
import { Container, EmptyState, PageHeader } from "@/components/ui/States";

/** Página institucional servida pela versão publicada no CMS (tipo page, vertical geral). */
export async function CmsPage({ slug, fallbackTitle, eyebrow, emptyText, required, header }: { slug: string; fallbackTitle: string; eyebrow?: string; emptyText?: string; required?: boolean; /** Abertura própria no lugar do cabeçalho padrão. */ header?: (page: { title: string; intro?: string | null }) => React.ReactNode }) {
  const page = await getPublished("geral", slug);
  if (!page && required) notFound();
  const title = page?.title ?? fallbackTitle;
  const intro = page && !summaryIsRepeated(page.summary, page.bodyMd) ? page.summary : undefined;
  return (
    <>
    {header?.({ title, intro })}
    <Container className="py-16 md:py-24">
      {!header && <PageHeader eyebrow={eyebrow} title={title} intro={intro} />}
      {page ? (
        <>
          <Narration text={contentNarrationText(page)} />
          <div className="prose-mv" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.bodyMd) }} />
        </>
      ) : (
        <EmptyState title="Página em preparação">{emptyText ?? "Este conteúdo está em revisão e será publicado em breve."}</EmptyState>
      )}
      <RelatedPages section={slug} exclude={slug} />
    </Container>
    </>
  );
}

/** Páginas que o CMS marcou para aparecer numa seção (meta.section = chave da seção ou "sobre"). */
export async function RelatedPages({ section, exclude, title = "Leia também" }: { section: string; exclude?: string; title?: string }) {
  const pages = (await listPublishedPages()).filter((p) => p.slug !== exclude && pagePlacement(p.meta).section === section);
  if (pages.length === 0) return null;
  return (
    <section aria-label={title} className="my-14 border-t border-line pt-8">
      <h2 className="mb-4 text-sm uppercase tracking-widest text-muted">{title}</h2>
      <ul className="grid gap-4 md:grid-cols-2">
        {pages.map((p) => (
          <li key={p.id}>
            <Link href={`/${p.slug}`} className="block rounded border border-line p-5 hover:border-navy">
              <span className="font-display text-2xl text-navy">{p.title}</span>
              {p.summary && <span className="mt-2 line-clamp-3 block text-ink/75">{p.summary}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function cmsPageMetadata(slug: string, fallbackTitle: string) {
  const page = await getPublished("geral", slug);
  return { title: page?.seoTitle ?? page?.title ?? fallbackTitle, description: page?.seoDescription ?? page?.summary ?? undefined, alternates: { canonical: `/${slug}` } };
}
