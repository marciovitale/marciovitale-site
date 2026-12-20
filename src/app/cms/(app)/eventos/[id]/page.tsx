import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { can } from "@/lib/auth/rbac";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, CmsHeader, Field, Flash, Section, Select, Table } from "@/components/cms/ui";
import { eventCapacityStatus } from "@/modules/events/service";
import { formatDate } from "@/lib/site";
import { EventFields } from "../EventFields";
import { inviteAction, revokeInvite, updateEvent } from "../actions";

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const user = await pageUser("events:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [e] = await db.select().from(schema.events).where(eq(schema.events.id, id));
  if (!e) notFound();
  const [assets, invites, cap] = await Promise.all([
    db.select({ id: schema.assets.id, originalFilename: schema.assets.originalFilename }).from(schema.assets).where(eq(schema.assets.visibility, "public")),
    db.select().from(schema.eventInvites).where(eq(schema.eventInvites.eventId, id)),
    eventCapacityStatus(id),
  ]);
  const canRsvps = can(user.roles, "events:rsvps");
  const rsvps = canRsvps ? await db.select().from(schema.eventRsvps).where(eq(schema.eventRsvps.eventId, id)).orderBy(asc(schema.eventRsvps.createdAt)) : [];
  return (
    <>
      <CmsHeader title={e.title}><Badge>{e.status}</Badge> · confirmados {cap.confirmed}{e.capacity ? ` / ${e.capacity}` : ""} · espera {cap.waitlisted} {e.status !== "draft" && <> · <Link href={`/eventos/${e.slug}`} target="_blank" className="underline">ver no site</Link></>}</CmsHeader>
      <Flash searchParams={sp} />
      <ActionForm action={updateEvent.bind(null, id)} className="mb-8 max-w-4xl space-y-4">
        <EventFields e={e} assets={assets} />
        <Select label="Status" name="status" defaultValue={e.status} options={[["draft", "Rascunho"], ["published", "Publicado"], ["cancelled", "Cancelado"], ["completed", "Realizado"]]} />
        <Button>Salvar evento</Button>
      </ActionForm>
      <Section title="Convites individuais" description="Link com token aleatório (guardado só como hash), expiração, limite de acompanhantes e revogação.">
        <ul className="mb-4 space-y-1 text-sm">
          {invites.map((i) => (
            <li key={i.id} className="flex items-center gap-3">{i.label} · +{i.guestLimit} {i.revokedAt ? <Badge tone="bad">revogado</Badge> : i.expiresAt && i.expiresAt < new Date() ? <Badge>expirado</Badge> : <form action={revokeInvite.bind(null, id, i.id)}><button type="submit" className="text-red-700 underline">revogar</button></form>}</li>
          ))}
        </ul>
        <ActionForm action={inviteAction.bind(null, id)} className="grid gap-3 md:grid-cols-4">
          <Field label="Para" name="label" required />
          <Field label="Acompanhantes" name="guestLimit" type="number" min={0} max={10} defaultValue={0} />
          <Field label="Expira em (Brasília)" name="expiresAt" type="datetime-local" />
          <div className="self-end"><Button variant="secondary">Gerar convite</Button></div>
        </ActionForm>
      </Section>
      {canRsvps && (
        <Section title={`Confirmações (${rsvps.length})`} description="Lista nunca exibida no site.">
          <p className="mb-3"><a href={`/api/admin/events/${id}/rsvps.csv`} className="text-sm text-navy underline">Exportar CSV</a></p>
          <Table head={["Nome", "E-mail", "Pessoas", "Status", "Data"]}>
            {rsvps.map((r) => (
              <tr key={r.id}><td className="px-3 py-2">{r.name}</td><td className="px-3 py-2">{r.emailNormalized}</td><td className="px-3 py-2">{r.partySize}</td><td className="px-3 py-2">{r.status}</td><td className="px-3 py-2">{formatDate(r.createdAt, { dateStyle: "short", timeStyle: "short" })}</td></tr>
            ))}
          </Table>
        </Section>
      )}
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
