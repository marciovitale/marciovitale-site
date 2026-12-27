import { Check, Field, Select, TextArea } from "@/components/cms/ui";
import { VERTICALS } from "@/modules/content/verticals";
import { isMuralType } from "@/modules/mural/kinds";
import { MuralFields } from "../mural/MuralFields";

const SECTION_OPTIONS = [
  ["", "Nenhuma (só pelo endereço e pelo rodapé)"],
  ["sobre", "Sobre"],
  ...VERTICALS.filter((v) => v.key !== "nas-redes").map((v) => [v.key, v.title] as const),
] as const;

export function ContentFields({ v, type, albums = [] }: { type?: string; albums?: { slug: string; title: string }[]; v?: { title?: string; summary?: string | null; bodyMd?: string; seoTitle?: string | null; seoDescription?: string | null; tags?: string[]; meta?: unknown } }) {
  const meta = (v?.meta ?? {}) as { externalUrl?: string; externalLabel?: string; coverUrl?: string; showInFooter?: boolean; section?: string };
  if (type && isMuralType(type)) return <MuralFields v={v} albums={albums} />;
  const showPlacement = !type || type === "page";
  return (
    <div className="grid gap-4">
      <Field label="Título" name="title" required defaultValue={v?.title} maxLength={200} />
      <TextArea label="Resumo" name="summary" rows={2} defaultValue={v?.summary} hint="Usado em cards, busca e Open Graph." />
      <TextArea label="Texto (Markdown)" name="bodyMd" rows={18} defaultValue={v?.bodyMd} hint="Markdown sanitizado: sem HTML/JS arbitrário." />
      <Field label="Tags (separadas por vírgula)" name="tags" defaultValue={v?.tags?.join(", ")} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Link externo (https)" name="externalUrl" defaultValue={meta.externalUrl} hint="Substack, Spotify, loja do livro… Só links confirmados." />
        <Field label="Rótulo do link" name="externalLabel" defaultValue={meta.externalLabel} />
      </div>
      <Field label="Capa do álbum ou do livro (opcional)" name="coverUrl" defaultValue={meta.coverUrl} hint="Música: a capa vem do Spotify automaticamente; preencha só se ela não aparecer. Livro: endereço da imagem na Mídia do site. As citações do livro são os blocos que começam com > no texto." />
      {showPlacement && (
        <fieldset className="grid gap-4 rounded border border-line p-4">
          <legend className="px-1 text-sm font-medium">Onde esta página aparece no site</legend>
          <p className="text-xs text-muted">Vale para o tipo Página. O endereço é sempre /slug (ex.: /pratica-artistica). Artigos e demais tipos já aparecem na lista da própria seção.</p>
          <Check label="Mostrar no rodapé (Informações)" name="showInFooter" defaultChecked={meta.showInFooter === true} />
          <Select label="Mostrar também como destaque na seção" name="section" options={SECTION_OPTIONS} defaultValue={meta.section ?? ""} hint="A página aparece em um bloco no topo da seção escolhida." />
        </fieldset>
      )}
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
