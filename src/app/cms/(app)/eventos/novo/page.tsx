import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader } from "@/components/cms/ui";
import { EventFields } from "../EventFields";
import { createEvent } from "../actions";

async function Form() {
  await pageUser("events:write");
  const assets = await db.select({ id: schema.assets.id, originalFilename: schema.assets.originalFilename }).from(schema.assets).where(eq(schema.assets.visibility, "public"));
  return <ActionForm action={createEvent} className="max-w-4xl space-y-4"><EventFields assets={assets} /><Button>Criar rascunho</Button></ActionForm>;
}

export default function Page() {
  return <><CmsHeader title="Novo evento" /><Suspense fallback={<p>Carregando…</p>}><Form /></Suspense></>;
}
