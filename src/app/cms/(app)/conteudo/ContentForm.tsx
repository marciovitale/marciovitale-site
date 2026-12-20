import { Field, TextArea } from "@/components/cms/ui";

export function ContentFields({ v }: { v?: { title?: string; summary?: string | null; bodyMd?: string; seoTitle?: string | null; seoDescription?: string | null; tags?: string[]; meta?: unknown } }) {
  const meta = (v?.meta ?? {}) as { externalUrl?: string; externalLabel?: string; coverUrl?: string };
  return (
    <div className="grid gap-4">
      <Field label="Título" name="title" required defaultValue={v?.title} maxLength={200} />
      <TextArea label="Resumo" name="summary" rows={2} defaultValue={v?.summary} hint="Usado em cards, busca e Open Graph." />
      <TextArea label="Texto (Markdown)" name="bodyMd" rows={18} defaultValue={v?.bodyMd} hint="Markdown sanitizado: sem HTML/JS arbitrário. Em poesias, quebras de linha são preservadas." />
      <Field label="Tags (separadas por vírgula)" name="tags" defaultValue={v?.tags?.join(", ")} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Link externo (https)" name="externalUrl" defaultValue={meta.externalUrl} hint="Substack, Spotify, loja do livro… Só links confirmados." />
        <Field label="Rótulo do link" name="externalLabel" defaultValue={meta.externalLabel} />
      </div>
      <Field label="Capa do álbum (opcional, imagem do Spotify)" name="coverUrl" defaultValue={meta.coverUrl} hint="Música: a capa vem do Spotify automaticamente; preencha só se ela não aparecer." />
      <details className="rounded border border-line p-4">
        <summary className="cursor-pointer text-sm font-medium">SEO</summary>
        <div className="mt-4 grid gap-4">
          <Field label="Título SEO" name="seoTitle" defaultValue={v?.seoTitle} maxLength={120} />
          <TextArea label="Descrição SEO" name="seoDescription" rows={2} defaultValue={v?.seoDescription} />
        </div>
      </details>
    </div>
  );
}
