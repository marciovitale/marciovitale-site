import { Check, Field, Select, TextArea } from "@/components/cms/ui";

export function CollectionFields({ c, assets }: { c?: Partial<{ code: string; slug: string; title: string; summary: string | null; bodyMd: string; curatorialNote: string | null; sort: number; featured: boolean; isPublic: boolean; coverAssetId: string | null }>; assets: { id: string; originalFilename: string }[] }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Código da coleção" name="code" required defaultValue={c?.code} pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*" hint="Identificador único e estável (ex.: MV-GC). Usado na oferta da coleção completa e em catálogos/livros." />
        <Field label="Título" name="title" required defaultValue={c?.title} />
        <Field label="Slug" name="slug" required defaultValue={c?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
      </div>
      <TextArea label="Resumo" name="summary" rows={2} defaultValue={c?.summary} />
      <TextArea label="Texto curatorial (Markdown)" name="bodyMd" rows={8} defaultValue={c?.bodyMd} />
      <TextArea label="Nota de interpretação" name="curatorialNote" rows={2} defaultValue={c?.curatorialNote} hint="Distinga leitura curatorial de intenção declarada pelo artista." />
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Ordem" name="sort" type="number" defaultValue={c?.sort ?? 0} />
        <Select label="Capa" name="coverAssetId" defaultValue={c?.coverAssetId ?? ""} options={[["", "—"], ...assets.map((a) => [a.id, a.originalFilename] as const)]} />
        <div className="space-y-2 pt-6">
          <Check name="featured" label="Destaque" defaultChecked={c?.featured} />
          {c && <Check name="isPublic" label="Pública" defaultChecked={c.isPublic} />}
        </div>
      </div>
    </div>
  );
}
