import { Suspense } from "react";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader, Field, Select } from "@/components/cms/ui";
import { CONTENT_TYPE_LABEL, VERTICALS } from "@/modules/content/verticals";
import { isMuralType } from "@/modules/mural/kinds";
import { imageSources } from "@/modules/art/flipbooks";
import { ContentFields } from "../ContentForm";
import { createAction } from "../actions";

async function Form() {
  await pageUser("content:write");
  const covers = (await imageSources()).filter((s) => s.live);
  return (
    <ActionForm action={createAction} className="max-w-4xl space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <Select label="Tipo" name="type" options={Object.entries(CONTENT_TYPE_LABEL).filter(([t]) => !isMuralType(t))} defaultValue="article" />
        <Select label="Seção" name="vertical" options={[...VERTICALS.filter((v) => v.key !== "nas-redes").map((v) => [v.key, v.title] as const), ["geral", "Institucional (páginas)"] as const]} />
        <Field label="Slug (URL)" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" hint="ex.: geometria-e-musica. Páginas institucionais: sobre, imprensa, privacidade…" />
      </div>
      <ContentFields covers={covers} />
      <Button>Criar rascunho</Button>
    </ActionForm>
  );
}

export default function Page() {
  return (
    <>
      <CmsHeader title="Novo conteúdo" action={{ href: "/cms/mural", label: "Letra, canção ou poesia" }}>Letras, canções e poesias entram pelo Mural.</CmsHeader>
      <Suspense fallback={<p>Carregando…</p>}><Form /></Suspense>
    </>
  );
}
