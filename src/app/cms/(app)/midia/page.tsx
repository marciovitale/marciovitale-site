import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, Check, CmsHeader, Field, Section, Select } from "@/components/cms/ui";
import { reviewAssetAction, uploadAction } from "./actions";

async function Library() {
  await pageUser("art:write");
  const assets = await db.select().from(schema.assets).orderBy(desc(schema.assets.createdAt)).limit(200);
  return (
    <>
      <Section title="Enviar derivada de exibição" description="JPEG, PNG, WebP ou AVIF até 4 MB. Não envie originais em alta resolução: eles ficam no arquivo privado (private-import/).">
        <ActionForm action={uploadAction} className="grid gap-3 md:grid-cols-4">
          <label className="text-sm font-medium md:col-span-2">Arquivo<input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" required className="mt-1 block w-full text-sm" /></label>
          <Field label="Texto alternativo" name="alt" />
          <Field label="Crédito" name="credit" />
          <div className="md:col-span-4"><Button>Enviar</Button></div>
        </ActionForm>
      </Section>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {assets.map((a) => (
          <li key={a.id} className="rounded border border-line bg-surface p-4">
            {a.url && a.mime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.url} alt={a.alt ?? ""} className="mb-3 aspect-[4/3] w-full bg-canvas object-contain" loading="lazy" />
            )}
            <p className="truncate text-sm font-medium">{a.originalFilename}</p>
            <p className="mb-2 text-xs text-muted">{a.width}×{a.height} · {(a.bytes / 1024).toFixed(0)} KB · <Badge tone={a.approved ? "ok" : "warn"}>{a.approved ? "aprovada" : "não aprovada"}</Badge> <Badge tone={a.rightsStatus === "cleared" ? "ok" : "warn"}>{a.rightsStatus}</Badge></p>
            <ActionForm action={reviewAssetAction.bind(null, a.id)} className="space-y-2">
              <Field label="Alt" name="alt" defaultValue={a.alt} />
              <Field label="Crédito" name="credit" defaultValue={a.credit} />
              <Select label="Direitos" name="rightsStatus" defaultValue={a.rightsStatus} options={[["pending", "Pendentes"], ["cleared", "Liberados"], ["restricted", "Restritos"]]} />
              <Check name="approved" label="Aprovada para uso público" defaultChecked={a.approved} />
              <Button variant="secondary">Salvar</Button>
            </ActionForm>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Page() {
  return <><CmsHeader title="Mídia" /><Suspense fallback={<p>Carregando…</p>}><Library /></Suspense></>;
}
