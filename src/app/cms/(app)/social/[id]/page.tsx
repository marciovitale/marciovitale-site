import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, CmsHeader, Field, Flash, Section, Select, TextArea } from "@/components/cms/ui";
import { SOCIAL_PROVIDERS, providerLabel } from "@/modules/social/providers";
import { markManualPublished, postStatus, saveVariant } from "../actions";

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await pageUser("social:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await db.select().from(schema.socialPosts).where(eq(schema.socialPosts.id, id));
  if (!p) notFound();
  const variants = await db.select({ v: schema.socialVariants, a: schema.socialAccounts }).from(schema.socialVariants).innerJoin(schema.socialAccounts, eq(schema.socialAccounts.id, schema.socialVariants.accountId)).where(eq(schema.socialVariants.postId, id));
  return (
    <>
      <CmsHeader title={p.title}><Badge>{p.status}</Badge>{p.canonicalUrl && <> · {p.canonicalUrl}</>}</CmsHeader>
      <Flash searchParams={sp} />
      <Section title="Revisão">
        <ActionForm action={postStatus.bind(null, id)} className="flex flex-wrap items-end gap-3">
          <Select label="Status" name="status" defaultValue={p.status} options={[["draft", "Rascunho"], ["approved", "Aprovado"], ["scheduled", "Agendado (planejamento)"]]} />
          <Field label="Data planejada (Brasília)" name="scheduledAt" type="datetime-local" />
          <Button variant="secondary">Atualizar</Button>
        </ActionForm>
      </Section>
      {variants.map(({ v, a }) => {
        const max = SOCIAL_PROVIDERS[a.provider]?.maxChars;
        return (
          <Section key={v.id} title={`${providerLabel(a.provider)} — ${a.handle}`} description={`Modo manual: copie o texto, publique na rede e registre a URL real.${max ? ` Limite aproximado: ${max} caracteres (atual: ${v.text.length}).` : ""}`}>
            {max && v.text.length > max && <p className="mb-2 text-sm text-red-700">Texto acima do limite desta rede.</p>}
            <ActionForm action={saveVariant.bind(null, id, v.id)}>
              <TextArea label="Texto da variante" name="text" rows={6} defaultValue={v.text} />
              <Button variant="secondary">Salvar variante</Button>
            </ActionForm>
            <div className="mt-4 border-t border-line pt-4">
              {v.status === "published_manual" ? (
                <p className="text-sm">Publicado: <a href={v.manualPublishedUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="underline">{v.manualPublishedUrl}</a></p>
              ) : (
                <ActionForm action={markManualPublished.bind(null, id, v.id)} className="flex flex-wrap items-end gap-3">
                  <Field label="URL do post publicado" name="publishedUrl" required />
                  <Button variant="secondary">Registrar publicação manual</Button>
                </ActionForm>
              )}
              <p className="mt-2"><a href={a.url} target="_blank" rel="noopener noreferrer" className="text-sm text-navy underline">Abrir {providerLabel(a.provider)} ↗</a></p>
            </div>
          </Section>
        );
      })}
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
