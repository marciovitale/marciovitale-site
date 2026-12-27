import Link from "next/link";
import { Suspense } from "react";
import { can } from "@/lib/auth/rbac";
import { pageUser } from "@/lib/cms/page-guard";
import { formatDate } from "@/lib/site";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, CmsHeader, Flash, Section, Table } from "@/components/cms/ui";
import { CONTENT_TYPE_LABEL, type ContentType } from "@/modules/content/verticals";
import { listMuralForCms, listMusicAlbums } from "@/modules/mural/cms";
import { MURAL_KINDS } from "@/modules/mural/kinds";
import { createMuralAction } from "./actions";
import { MuralFields } from "./MuralFields";

export const metadata = { title: "Mural" };

async function Mural({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const user = await pageUser("content:write");
  const [sp, rows, albums] = await Promise.all([searchParams, listMuralForCms(), listMusicAlbums()]);
  const canPublish = can(user.roles, "content:publish");
  return (
    <>
      <Flash searchParams={sp} />
      <Section title="Novo texto">
        {/* A chave refaz o formulário em branco depois de cada texto salvo. */}
        <ActionForm key={rows.length} action={createMuralAction} className="max-w-4xl" keepValues>
          <div className="mb-4 grid gap-5">
          <fieldset>
            <legend className="text-sm font-medium">O que é</legend>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {MURAL_KINDS.map((k, i) => (
                <label key={k.type} className="flex items-baseline gap-2">
                  <input type="radio" name="type" value={k.type} defaultChecked={i === 0} />
                  <span>{CONTENT_TYPE_LABEL[k.type]} <span className="text-muted">({k.hint})</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          <MuralFields albums={albums} isNew />
          <div className="flex flex-wrap gap-3">
            {canPublish && <Button name="intent" value="publish">Publicar no mural</Button>}
            <Button name="intent" value="draft" variant={canPublish ? "secondary" : "primary"}>Salvar como rascunho</Button>
          </div>
          </div>
        </ActionForm>
      </Section>
      <Table head={["Título", "Tipo", "No site", "Atualizado"]}>
        {rows.map(({ c, title, meta }) => (
          <tr key={c.id}>
            <td className="px-3 py-2"><Link href={`/cms/conteudo/${c.id}`} className="text-navy underline">{title ?? c.slug}</Link>{(meta as { pinned?: boolean } | null)?.pinned && <span className="ml-2 text-xs text-muted">fixado</span>}</td>
            <td className="px-3 py-2">{CONTENT_TYPE_LABEL[c.type as ContentType]}</td>
            <td className="px-3 py-2">
              {!c.publishedVersionId ? <Badge>Não publicado</Badge> : <Badge tone="ok">No ar</Badge>}
              {c.publishedVersionId && c.publishedVersionId !== c.draftVersionId && <span className="ml-2 text-xs text-muted">com alterações não publicadas</span>}
            </td>
            <td className="px-3 py-2">{formatDate(c.updatedAt, { dateStyle: "short", timeStyle: "short" })}</td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">Nenhum texto ainda. Cole o primeiro acima.</td></tr>}
      </Table>
    </>
  );
}

export default function Page(props: { searchParams: Promise<Record<string, string>> }) {
  return (
    <>
      <CmsHeader title="Mural"><Link href="/mural" target="_blank" className="underline">Ver o mural no site</Link></CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><Mural {...props} /></Suspense>
    </>
  );
}
