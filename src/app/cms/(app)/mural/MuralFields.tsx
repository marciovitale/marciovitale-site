import { Check, Field, Select, TextArea } from "@/components/cms/ui";

type Values = { title?: string; summary?: string | null; bodyMd?: string; tags?: string[]; meta?: unknown };

/** Campos de uma letra, canção ou poesia: o mesmo formulário para criar e editar. */
export function MuralFields({ v, albums, isNew = false }: { v?: Values; albums: { slug: string; title: string }[]; isNew?: boolean }) {
  const meta = (v?.meta ?? {}) as { externalUrl?: string; writtenAt?: string; credits?: string; album?: string; pinned?: boolean };
  return (
    <div className="grid gap-4">
      <Field label="Título" name="title" required={!isNew} defaultValue={v?.title} maxLength={200} hint={isNew ? "Sem título? Deixe em branco: o primeiro verso vira o título." : undefined} />
      <TextArea label="Texto" name="bodyMd" rows={18} required defaultValue={v?.bodyMd} hint="Cole como escreveu: quebras de linha, estrofes e recuos aparecem iguais no site. Para marcar uma parte, use uma linha só com [Refrão]." />
      <div className="grid gap-4 md:grid-cols-2">
        <Select label="Álbum (opcional)" name="album" defaultValue={meta.album ?? ""} options={[["", "Nenhum"], ...albums.map((a) => [a.slug, a.title] as const)]} hint="A letra também aparece na página do álbum e na galeria virtual." />
        <Field label="Link para ouvir (opcional)" name="externalUrl" type="url" defaultValue={meta.externalUrl} hint="Com o link da faixa no Spotify, a página ganha o player." />
        <Field label="Quando foi escrita (opcional)" name="writtenAt" defaultValue={meta.writtenAt} maxLength={60} hint="Do jeito que você lembra: 2019, verão de 1998…" />
        <Field label="Parceria e créditos (opcional)" name="credits" defaultValue={meta.credits} maxLength={200} hint="Em branco, o texto sai assinado só por Marcio Vitale." />
      </div>
      <TextArea label="Nota sobre o texto (opcional)" name="summary" rows={2} defaultValue={v?.summary} hint="Uma ou duas frases suas, mostradas junto do texto e na busca." />
      <Field label="Temas (separados por vírgula)" name="tags" defaultValue={v?.tags?.join(", ")} />
      <Check label="Fixar no começo do mural" name="pinned" defaultChecked={meta.pinned === true} />
    </div>
  );
}
