import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader } from "@/components/cms/ui";
import { CollectionFields } from "../CollectionFields";
import { createCollection } from "../actions";

async function Form() {
  await pageUser("art:write");
  const assets = await db.select({ id: schema.assets.id, originalFilename: schema.assets.originalFilename }).from(schema.assets).where(eq(schema.assets.visibility, "public"));
  return <ActionForm action={createCollection} className="max-w-3xl space-y-4"><CollectionFields assets={assets} /><Button>Criar</Button></ActionForm>;
}

export default function Page() {
  return <><CmsHeader title="Nova coleção" /><Suspense fallback={<p>Carregando…</p>}><Form /></Suspense></>;
}
