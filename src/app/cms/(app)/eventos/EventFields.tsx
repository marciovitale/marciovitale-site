import { Check, Field, Select, TextArea } from "@/components/cms/ui";

function local(d: Date | null | undefined) {
  if (!d) return undefined;
  // Exibe no horário de Brasília (UTC-3) para o campo datetime-local.
  return new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 16);
}

type E = Partial<{ slug: string; title: string; summary: string | null; bodyMd: string; kind: string; startAt: Date; endAt: Date | null; modality: string; venueName: string | null; addressPublic: string | null; onlineUrlPrivate: string | null; accessibility: string | null; capacity: number | null; guestLimit: number; rsvpOpensAt: Date | null; rsvpClosesAt: Date | null; rsvpEnabled: boolean; inviteOnly: boolean; coverAssetId: string | null; coverAlt: string | null }>;

export function EventFields({ e = {}, assets }: { e?: E; assets: { id: string; originalFilename: string }[] }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Título" name="title" required defaultValue={e.title} />
        <Field label="Slug" name="slug" required defaultValue={e.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
      </div>
      <TextArea label="Resumo" name="summary" rows={2} defaultValue={e.summary} />
      <TextArea label="Descrição (Markdown)" name="bodyMd" rows={6} defaultValue={e.bodyMd} />
      <div className="grid gap-4 md:grid-cols-4">
        <Select label="Tipo" name="kind" defaultValue={e.kind} options={[["exposicao", "Exposição"], ["vernissage", "Vernissage"], ["show", "Show"], ["lancamento", "Lançamento"], ["palestra", "Palestra"], ["workshop", "Workshop"], ["encontro", "Encontro"]]} />
        <Select label="Modalidade" name="modality" defaultValue={e.modality} options={[["presencial", "Presencial"], ["online", "Online"], ["hibrido", "Híbrido"]]} />
        <Field label="Início (Brasília)" name="startAt" type="datetime-local" required defaultValue={local(e.startAt)} />
        <Field label="Término (Brasília)" name="endAt" type="datetime-local" defaultValue={local(e.endAt)} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Local" name="venueName" defaultValue={e.venueName} />
        <Field label="Endereço público" name="addressPublic" defaultValue={e.addressPublic} hint="Não publique endereço privado sem aprovação." />
      </div>
      <Field label="Link online (privado, enviado só a confirmados)" name="onlineUrlPrivate" defaultValue={e.onlineUrlPrivate} />
      <Field label="Acessibilidade" name="accessibility" defaultValue={e.accessibility} />
      <div className="grid gap-4 md:grid-cols-4">
        <Field label="Capacidade (vazio = ilimitada)" name="capacity" type="number" min={1} defaultValue={e.capacity} />
        <Field label="Acompanhantes por pessoa" name="guestLimit" type="number" min={0} max={10} defaultValue={e.guestLimit ?? 0} />
        <Field label="RSVP abre" name="rsvpOpensAt" type="datetime-local" defaultValue={local(e.rsvpOpensAt)} />
        <Field label="RSVP fecha" name="rsvpClosesAt" type="datetime-local" defaultValue={local(e.rsvpClosesAt)} />
      </div>
      <div className="flex flex-wrap gap-6">
        <Check name="rsvpEnabled" label="Aceita RSVP pelo site" defaultChecked={e.rsvpEnabled ?? true} />
        <Check name="inviteOnly" label="Somente convidados (link individual)" defaultChecked={e.inviteOnly} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Select label="Capa" name="coverAssetId" defaultValue={e.coverAssetId ?? ""} options={[["", "—"], ...assets.map((a) => [a.id, a.originalFilename] as const)]} />
        <Field label="Texto alternativo da capa" name="coverAlt" defaultValue={e.coverAlt} />
      </div>
    </div>
  );
}
