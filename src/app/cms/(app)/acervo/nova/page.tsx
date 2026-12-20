import { Suspense } from "react";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader } from "@/components/cms/ui";
import { ArtworkFields } from "../ArtworkFields";
import { createArtworkAction } from "../actions";

async function Form() {
  await pageUser("art:write");
  return (
    <ActionForm action={createArtworkAction} className="max-w-4xl space-y-6">
      <ArtworkFields />
      <Button>Cadastrar como rascunho</Button>
    </ActionForm>
  );
}

export default function Page() {
  return (
    <>
      <CmsHeader title="Cadastrar obra">O código de inventário BV-AAAA-NNNN usa o ano de registro, não o de criação.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><Form /></Suspense>
    </>
  );
}
