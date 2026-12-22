import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, Check, CmsHeader, Field, Select } from "@/components/cms/ui";
import { createFlipbookAction } from "../actions";

type Props = { searchParams: Promise<Record<string, string>> };

async function Form({ searchParams }: Props) {
  await pageUser("art:write");
  const { colecao } = await searchParams;
  const cols = await db.select({ id: schema.collections.id, title: schema.collections.title }).from(schema.collections).orderBy(asc(schema.collections.sort));
  if (cols.length === 0) return <p>Crie uma coleção antes de montar um flipbook.</p>;
  const current = cols.find((c) => c.id === colecao);
  return (
    <ActionForm action={createFlipbookAction} className="max-w-xl space-y-4">
      <Select label="Coleção" name="collectionId" defaultValue={current?.id} options={cols.map((c) => [c.id, c.title] as const)} hint="O flipbook aparece na página desta coleção." />
      <Field label="Título" name="title" required maxLength={200} defaultValue={current?.title} />
      <Check name="withArtworks" label="Começar com todas as obras da coleção" defaultChecked hint="Depois você tira, inclui e reordena as páginas." />
      <Button>Criar e montar</Button>
    </ActionForm>
  );
}

export default function Page(props: Props) {
  return <><CmsHeader title="Novo flipbook" /><Suspense fallback={<p>Carregando…</p>}><Form {...props} /></Suspense></>;
}
