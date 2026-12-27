import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, CmsHeader, Flash, Section } from "@/components/cms/ui";
import { listVersions, publicPathFor } from "@/modules/content/service";
import { can } from "@/lib/auth/rbac";
import { formatDate } from "@/lib/site";
import { imageSources } from "@/modules/art/flipbooks";
import { ContentFields } from "../ContentForm";
import { narrateAction, restoreAction, saveAction, transitionAction } from "../actions";
import { findNarration, narrationConfigured } from "@/modules/narration/service";
import { contentNarrationText } from "@/modules/narration/text";
import { listMusicAlbums } from "@/modules/mural/cms";
import { isMuralType } from "@/modules/mural/kinds";
import { pagePlacement } from "@/modules/content/queries";
import { verticalByKey } from "@/modules/content/verticals";

const NEXT: Record<string, [string, string, "primary" | "secondary" | "danger"][]> = {
  draft: [["in_review", "Enviar para revisão", "primary"], ["archived", "Arquivar", "secondary"]],
  in_review: [["approved", "Aprovar", "primary"], ["draft", "Devolver para rascunho", "secondary"]],
  approved: [["published", "Publicar agora", "primary"], ["draft", "Voltar para rascunho", "secondary"]],
  scheduled: [["published", "Publicar agora", "primary"], ["approved", "Cancelar agendamento", "secondary"]],
  published: [["in_review", "Revisar nova versão", "secondary"], ["archived", "Despublicar e arquivar", "danger"]],
  archived: [["draft", "Reabrir como rascunho", "secondary"]],
};

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const user = await pageUser("content:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await db.select().from(schema.contents).where(eq(schema.contents.id, id));
  if (!c) notFound();
  const versions = await listVersions(id);
  const draft = versions.find((v) => v.id === c.draftVersionId) ?? versions[0];
  const published = versions.find((v) => v.id === c.publishedVersionId);
  const canPublish = can(user.roles, "content:publish");
  const path = publicPathFor(c);
  const isMural = isMuralType(c.type);
  const albums = isMural ? await listMusicAlbums() : [];
  const covers = c.type === "article" ? (await imageSources()).filter((s) => s.live) : [];
  const narrationText = published ? contentNarrationText(published) : null;
  const narration = narrationText ? await findNarration(narrationText) : null;
  const placement = pagePlacement((published?.meta ?? draft?.meta) as Record<string, unknown>);
  const where: string[] = [];
  if (c.type === "page") {
    where.push(`Página própria em ${path}`);
    if (placement.showInFooter) where.push("Rodapé, em Informações");
    if (placement.section) where.push(`Bloco no topo de ${placement.section === "sobre" ? "Sobre" : verticalByKey(placement.section)?.title ?? placement.section}`);
  } else if (isMural) {
    where.push(path, "Mural (/mural)", "Publicações recentes da home e busca");
  } else {
    const v = verticalByKey(c.vertical);
    where.push(`${path}`);
    if (((published?.meta ?? draft?.meta) as { magazine?: boolean } | undefined)?.magazine) where.push(`Revista (/revista/${c.slug})`);
    if (v) where.push(`Lista de ${v.title} (${v.path})`);
    where.push("Publicações recentes da home e busca");
  }
  return (
    <>
      <CmsHeader title={draft?.title ?? c.slug}>
        <Badge tone={c.status === "published" ? "ok" : "warn"}>{c.status}</Badge> · {publicPathFor(c)}
        {published && <> · <Link href={publicPathFor(c)} target="_blank" className="underline">ver publicado (v{published.versionNo})</Link></>}
        {" · "}<Link href={`/cms/conteudo/${c.id}/preview`} target="_blank" className="underline">pré-visualizar rascunho</Link>
      </CmsHeader>
      <Flash searchParams={sp} />
      <div className="grid gap-8 xl:grid-cols-[1fr_320px]">
        <ActionForm action={saveAction.bind(null, c.id)} keepValues>
          <ContentFields v={draft ?? undefined} type={c.type} albums={albums} covers={covers} />
          {isMural && canPublish ? (
            <div className="flex flex-wrap gap-3">
              <Button name="intent" value="publish">Salvar e publicar</Button>
              <Button name="intent" value="draft" variant="secondary">Salvar sem publicar</Button>
            </div>
          ) : (
            <Button>Salvar nova versão</Button>
          )}
        </ActionForm>
        <div>
          <Section title="Fluxo editorial">
            <div className="flex flex-col gap-2">
              {(NEXT[c.status] ?? []).map(([to, label, variant]) => (
                <ActionForm key={to} action={transitionAction.bind(null, c.id)} className="" confirm={to === "archived" ? "Despublicar este conteúdo?" : undefined}>
                  <input type="hidden" name="to" value={to} />
                  <Button variant={variant} disabled={["approved", "published", "archived"].includes(to) && !canPublish}>{label}</Button>
                </ActionForm>
              ))}
              {c.status === "approved" && (
                <ActionForm action={transitionAction.bind(null, c.id)} className="mt-3 space-y-2 border-t border-line pt-3">
                  <input type="hidden" name="to" value="scheduled" />
                  <label className="block text-sm">Agendar (horário de Brasília)<input type="datetime-local" name="scheduleAt" required className="mt-1 block w-full rounded border border-line px-2 py-1" /></label>
                  <Button variant="secondary" disabled={!canPublish}>Agendar publicação</Button>
                </ActionForm>
              )}
              {c.scheduleAt && <p className="text-sm text-muted">Agendado para {formatDate(c.scheduleAt, { dateStyle: "short", timeStyle: "short" })}</p>}
              {!canPublish && <p className="text-xs text-muted">Aprovar e publicar exigem papel PUBLISHER ou OWNER.</p>}
            </div>
          </Section>
          <Section title="Onde aparece no site">
            <ul className="list-disc space-y-1 pl-5 text-sm">{where.map((w) => <li key={w}>{w}</li>)}</ul>
            {c.status !== "published" && <p className="mt-2 text-xs text-muted">Só aparece depois de publicado.</p>}
            {c.type === "page" && !placement.showInFooter && !placement.section && <p className="mt-2 text-xs text-muted">Para a página ser encontrada, marque “Mostrar no rodapé” ou escolha uma seção no formulário e publique a nova versão.</p>}
            {published && <p className="mt-3"><Link href={path} target="_blank" className="text-navy underline">Abrir {path} ↗</Link></p>}
          </Section>
          <Section title="Narração">
            {!published ? (
              <p className="text-sm text-muted">A narração é gerada quando o texto é publicado.</p>
            ) : narration ? (
              <div className="space-y-2 text-sm">
                <p><Badge tone="ok">pronta</Badge> {narration.credit}</p>
                <audio controls preload="none" src={narration.url!} className="w-full" />
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <p><Badge tone="warn">sem áudio gravado</Badge> O botão “Ouvir” só aparece no site quando a narração ficar pronta.</p>
                {narrationConfigured() ? (
                  <ActionForm action={narrateAction.bind(null, c.id)} className="">
                    <Button variant="secondary" disabled={!canPublish}>Gerar narração agora</Button>
                  </ActionForm>
                ) : (
                  <p className="text-xs text-muted">ElevenLabs não configurada neste ambiente.</p>
                )}
                {narrationText && <p className="text-xs text-muted">{narrationText.length} caracteres (consome a cota mensal da ElevenLabs).</p>}
              </div>
            )}
          </Section>
          <Section title="Histórico de versões">
            <ol className="space-y-2 text-sm">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2">
                  <span>v{v.versionNo} · {formatDate(v.createdAt, { dateStyle: "short", timeStyle: "short" })}{v.id === c.publishedVersionId && <> · <Badge tone="ok">no ar</Badge></>}{v.id === c.draftVersionId && <> · <Badge>rascunho</Badge></>}</span>
                  {v.id !== c.draftVersionId && (
                    <form action={restoreAction.bind(null, c.id, v.id)}><button type="submit" className="text-navy underline">restaurar</button></form>
                  )}
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
