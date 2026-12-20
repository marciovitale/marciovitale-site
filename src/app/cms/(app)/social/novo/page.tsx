import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader, Field, TextArea } from "@/components/cms/ui";
import { providerLabel } from "@/modules/social/providers";
import { createPost } from "../actions";

async function Form() {
  await pageUser("social:write");
  const accounts = await db.select().from(schema.socialAccounts).orderBy(asc(schema.socialAccounts.sort));
  return (
    <ActionForm action={createPost} className="max-w-3xl space-y-4">
      <Field label="Título interno" name="title" required />
      <TextArea label="Texto mestre" name="masterText" rows={8} required hint="Cada canal recebe uma variante editável a partir deste texto." />
      <Field label="Link canônico (https)" name="canonicalUrl" hint="Página do site que é a fonte de verdade. UTMs podem ser adicionadas por canal." />
      <fieldset className="space-y-1 text-sm"><legend className="mb-1 font-medium">Canais</legend>
        {accounts.length === 0 && <p className="text-muted">Cadastre canais na Central de conexões.</p>}
        {accounts.map((a) => <label key={a.id} className="flex items-center gap-2"><input type="checkbox" name="accounts" value={a.id} /> {providerLabel(a.provider)} — {a.handle}</label>)}
      </fieldset>
      <Button>Criar rascunho</Button>
    </ActionForm>
  );
}

export default function Page() {
  return <><CmsHeader title="Novo post multicanal" /><Suspense fallback={<p>Carregando…</p>}><Form /></Suspense></>;
}
