import Link from "next/link";
import { Suspense } from "react";
import { asc, desc } from "drizzle-orm";
import { feedDate } from "@/modules/social/feed";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, Check, CmsHeader, Field, Section, Select, Table, TextArea } from "@/components/cms/ui";
import { SOCIAL_PROVIDERS, providerLabel } from "@/modules/social/providers";
import { formatDate } from "@/lib/site";
import { substackFeedUrl } from "@/modules/social/rss";
import { parsePost, profileFeed } from "@/modules/social/embed";
import { addFeedItems, saveAccount, updateFeedItem } from "./actions";

async function Hub() {
  await pageUser("social:write");
  const [accounts, posts, feed] = await Promise.all([
    db.select().from(schema.socialAccounts).orderBy(asc(schema.socialAccounts.sort)),
    db.select().from(schema.socialPosts).orderBy(desc(schema.socialPosts.updatedAt)).limit(100),
    db.select().from(schema.socialFeedItems).orderBy(desc(feedDate)),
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
          <div className="space-y-1 pt-5"><Check name="confirmed" label="Confirmado pelo titular" /><Check name="isPublic" label="Mostrar no site" /><Check name="showFeed" label="Mostrar o feed do perfil" defaultChecked /></div>
          <div className="self-end"><Button variant="secondary">Salvar canal</Button></div>
        </ActionForm>
      </Section>
      <Section title="Publicações em Nas Redes" description="O que o visitante vê em cada rede. Instagram, Spotify, Substack e canais do YouTube mostram as publicações mais recentes do perfil sozinhos. No LinkedIn (posts, artigos e newsletter), e para destacar uma publicação antiga em qualquer rede, cole aqui o link dela.">
        <div className="space-y-8">
          {accounts.map((a) => {
            const items = feed.filter((i) => i.accountId === a.id);
            const auto = profileFeed(a.provider, a.url) ?? (a.provider === "substack" ? substackFeedUrl(a.url) : null);
            return (
              <div key={a.id} className="border-t border-line pt-4 first:border-0 first:pt-0">
                <h3 className="text-lg text-navy">{providerLabel(a.provider)} — {a.handle}</h3>
                <p className="mt-1 text-sm text-muted">
                  {!a.isPublic || !a.confirmed ? "Canal fora do site: confirme e marque “Mostrar no site” acima para as publicações aparecerem." : auto ? (a.showFeed ? "Feed do perfil no ar, atualizado pela própria rede." : "Feed do perfil desligado.") : "Esta rede não oferece feed automático do perfil. Aparecem as publicações coladas abaixo."}
                </p>
                {items.length > 0 && (
                  <ul className="mt-3 divide-y divide-line rounded border border-line">
                    {items.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className="min-w-0 flex-1 break-all">
                          <a href={i.url} target="_blank" rel="noopener noreferrer" className="underline">{i.caption ?? i.url}</a>
                          {i.postedAt && <span className="text-muted"> · {formatDate(i.postedAt, { dateStyle: "short" })}</span>}
                          {!i.isPublic && <> <Badge tone="warn">oculta</Badge></>}
                          {!parsePost(a.provider, a.url, i.url)?.embed && <> <Badge>só link</Badge></>}
                        </span>
                        <ActionForm action={updateFeedItem.bind(null, i.id)} className="flex items-center gap-2">
                          <Button variant="secondary" name="op" value={i.isPublic ? "hide" : "show"}>{i.isPublic ? "Ocultar" : "Mostrar"}</Button>
                          <Button variant="secondary" name="op" value="remove">Tirar da lista</Button>
                        </ActionForm>
                      </li>
                    ))}
                  </ul>
                )}
                <ActionForm action={addFeedItems.bind(null, a.id)} className="mt-3 grid gap-3 md:grid-cols-[2fr_1fr_auto]">
                  <TextArea label="Links das publicações" name="links" rows={2} required hint="Um por linha. Também aceita o código “Incorporar” copiado da rede." />
                  <Field label="Legenda" name="caption" hint="Opcional, para um link só." />
                  <div className="md:pt-6"><Button>Colocar no site</Button></div>
                </ActionForm>
              </div>
            );
          })}
        </div>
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
