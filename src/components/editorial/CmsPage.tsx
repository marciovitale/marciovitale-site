import { getPublished } from "@/modules/content/queries";
import { renderMarkdown } from "@/lib/markdown";
import { Container, EmptyState, PageHeader } from "@/components/ui/States";

/** Página institucional servida pela versão publicada no CMS (tipo page, vertical geral). */
export async function CmsPage({ slug, fallbackTitle, eyebrow, emptyText }: { slug: string; fallbackTitle: string; eyebrow?: string; emptyText?: string }) {
  const page = await getPublished("geral", slug);
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow={eyebrow} title={page?.title ?? fallbackTitle} intro={page?.summary} />
      {page ? (
        <div className="prose-mv" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.bodyMd) }} />
      ) : (
        <EmptyState title="Página em preparação">{emptyText ?? "Este conteúdo está em revisão e será publicado em breve."}</EmptyState>
      )}
    </Container>
  );
}

export async function cmsPageMetadata(slug: string, fallbackTitle: string) {
  const page = await getPublished("geral", slug);
  return { title: page?.seoTitle ?? page?.title ?? fallbackTitle, description: page?.seoDescription ?? page?.summary ?? undefined, alternates: { canonical: `/${slug}` } };
}
