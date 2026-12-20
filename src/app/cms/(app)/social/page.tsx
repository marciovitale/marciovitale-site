import Link from "next/link";
import { Suspense } from "react";
import { asc, desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, Check, CmsHeader, Field, Section, Select, Table } from "@/components/cms/ui";
import { SOCIAL_PROVIDERS, providerLabel } from "@/modules/social/providers";
import { formatDate } from "@/lib/site";
import { saveAccount } from "./actions";

async function Hub() {
  await pageUser("social:write");
  const [accounts, posts] = await Promise.all([
    db.select().from(schema.socialAccounts).orderBy(asc(schema.socialAccounts.sort)),
    db.select().from(schema.socialPosts).orderBy(desc(schema.socialPosts.updatedAt)).limit(100),
  ]);
  return (
    <>
      <Section title="Central de conexões" description="P0: todos os canais operam em modo manual (link confirmado + composer + registro da URL publicada). Conectores OAuth oficiais (Meta, LinkedIn…) entram no P1, após revisão de app e escopos.">
        <Table head={["Rede", "Perfil", "Estado", "Confirmado", "No site", "Prioridade API"]}>
          {accounts.map((a) => (
            <tr key={a.id}>
              <td className="px-3 py-2">{providerLabel(a.provider)}</td>
              <td className="px-3 py-2"><a href={a.url} target="_blank" rel="noopener noreferrer" className="underline">{a.handle}</a></td>
              <td className="px-3 py-2"><Badge>manual</Badge></td>
              <td className="px-3 py-2">{a.confirmed ? "sim" : <Badge tone="warn">pendente</Badge>}</td>
              <td className="px-3 py-2">{a.isPublic ? "sim" : "não"}</td>
              <td className="px-3 py-2 text-xs text-muted">{SOCIAL_PROVIDERS[a.provider]?.apiPriority}</td>
            </tr>
          ))}
        </Table>
        <ActionForm action={saveAccount} className="mt-4 grid gap-3 md:grid-cols-6">
          <Select label="Rede" name="provider" options={Object.entries(SOCIAL_PROVIDERS).map(([k, v]) => [k, v.label] as const)} />
          <Field label="Perfil/handle" name="handle" required />
          <Field label="URL https" name="url" required />
          <Field label="Ordem" name="sort" type="number" defaultValue={0} />
          <div className="space-y-1 pt-5"><Check name="confirmed" label="Confirmado pelo titular" /><Check name="isPublic" label="Mostrar no site" /></div>
          <div className="self-end"><Button variant="secondary">Salvar canal</Button></div>
        </ActionForm>
      </Section>
      <Section title="Composer e calendário editorial">
        <p className="mb-3"><Link href="/cms/social/novo" className="rounded bg-navy px-4 py-2 text-sm text-white">Novo post multicanal</Link></p>
        <Table head={["Post", "Status", "Agendado (planejamento)", "Atualizado"]}>
          {posts.map((p) => (
            <tr key={p.id}>
              <td className="px-3 py-2"><Link href={`/cms/social/${p.id}`} className="text-navy underline">{p.title}</Link></td>
              <td className="px-3 py-2"><Badge>{p.status}</Badge></td>
              <td className="px-3 py-2">{p.scheduledAt ? formatDate(p.scheduledAt, { dateStyle: "short", timeStyle: "short" }) : "—"}</td>
              <td className="px-3 py-2">{formatDate(p.updatedAt, { dateStyle: "short" })}</td>
            </tr>
          ))}
        </Table>
      </Section>
    </>
  );
}

export default function Page() {
  return <><CmsHeader title="Social Hub" /><Suspense fallback={<p>Carregando…</p>}><Hub /></Suspense></>;
}
