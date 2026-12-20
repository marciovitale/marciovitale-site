import { Check, Field, TextArea } from "@/components/cms/ui";

type A = Partial<{
  originalTitle: string | null; curatorialTitle: string | null; curatorialTitleApprovedAt: Date | null; provisionalTitle: string | null;
  creationDate: string | null; creationPrecision: string | null; creationYear: number | null; medium: string | null; support: string | null;
  grammage: string | null; widthMm: number | null; heightMm: number | null; signature: string | null; verso: string | null; condition: string | null;
  provenance: string | null; privateLocation: string | null; narrativeShort: string | null; narrativeLong: string | null; techniqueTags: string[]; seoDescription: string | null;
}>;

/** Todos os campos são opcionais: desconhecido fica vazio, nunca preenchido com default apresentado como fato. */
export function ArtworkFields({ a = {} }: { a?: A }) {
  const tech = a.techniqueTags ?? [];
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Título original (inscrito pelo artista)" name="originalTitle" defaultValue={a.originalTitle} />
        <Field label="Título curatorial" name="curatorialTitle" defaultValue={a.curatorialTitle} />
        <Field label="Designação provisória" name="provisionalTitle" defaultValue={a.provisionalTitle} hint='ex.: "Sem título (2026)"' />
      </div>
      <Check name="approveCuratorialTitle" label="Título curatorial aprovado pelo autor" defaultChecked={Boolean(a.curatorialTitleApprovedAt)} />
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Data de criação (texto)" name="creationDate" defaultValue={a.creationDate} hint="ex.: fim de nov./início de dez. de 2026" />
        <Field label="Precisão" name="creationPrecision" defaultValue={a.creationPrecision} hint="dia, mês, ano, década, aproximada…" />
        <Field label="Ano (somente confirmado)" name="creationYear" type="number" defaultValue={a.creationYear} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Técnica" name="medium" defaultValue={a.medium} />
        <Field label="Suporte" name="support" defaultValue={a.support} />
        <Field label="Gramatura" name="grammage" defaultValue={a.grammage} />
      </div>
      <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="mb-1 font-medium">Filtros de técnica</legend>
        {[["digital-ipad", "Digital (iPad)"], ["nanquim", "Nanquim preto"], ["marcador", "Marcadores coloridos"]].map(([v, l]) => (
          <label key={v} className="flex items-center gap-1.5"><input type="checkbox" name="techniqueTags" value={v} defaultChecked={tech.includes(v)} /> {l}</label>
        ))}
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Largura (mm)" name="widthMm" type="number" min={1} defaultValue={a.widthMm} />
        <Field label="Altura (mm)" name="heightMm" type="number" min={1} defaultValue={a.heightMm} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Assinatura" name="signature" defaultValue={a.signature} />
        <Field label="Verso" name="verso" defaultValue={a.verso} />
      </div>
      <TextArea label="Condição" name="condition" rows={2} defaultValue={a.condition} hint="Indique se declarada pelo autor ou inspecionada." />
      <TextArea label="Proveniência" name="provenance" rows={2} defaultValue={a.provenance} />
      <Field label="Local de guarda (privado, nunca publicado)" name="privateLocation" defaultValue={a.privateLocation} />
      <TextArea label="Texto breve (público)" name="narrativeShort" rows={2} defaultValue={a.narrativeShort} />
      <TextArea label="Narrativa (pública)" name="narrativeLong" rows={6} defaultValue={a.narrativeLong} />
      <Field label="Descrição SEO" name="seoDescription" defaultValue={a.seoDescription} />
    </div>
  );
}
