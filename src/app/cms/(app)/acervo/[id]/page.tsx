import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { can } from "@/lib/auth/rbac";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, Check, CmsHeader, Field, Flash, Section, Select } from "@/components/cms/ui";
import { displayTitle } from "@/modules/art/display";
import { formatMoney } from "@/lib/money";
import { ArtworkFields } from "../ArtworkFields";
import * as A from "../actions";

const EVIDENCE = [["informed_by_artist", "Informado pelo artista"], ["documented", "Comprovado documentalmente"], ["unknown", "Desconhecido"], ["not_applicable", "Não aplicável"], ["pending", "Pendente"], ["contradictory", "Contraditório"]] as const;

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const user = await pageUser("art:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [a] = await db.select().from(schema.artworks).where(eq(schema.artworks.id, id));
  if (!a) notFound();
  const [facts, media, hotspots, cols, links, skus, assets, certs] = await Promise.all([
    db.select().from(schema.artworkFacts).where(eq(schema.artworkFacts.artworkId, id)),
    db.select({ m: schema.artworkMedia, url: schema.assets.url, approved: schema.assets.approved, rights: schema.assets.rightsStatus }).from(schema.artworkMedia).innerJoin(schema.assets, eq(schema.assets.id, schema.artworkMedia.assetId)).where(eq(schema.artworkMedia.artworkId, id)).orderBy(asc(schema.artworkMedia.position)),
    db.select().from(schema.artworkHotspots).where(eq(schema.artworkHotspots.artworkId, id)),
    db.select().from(schema.collections).orderBy(asc(schema.collections.sort)),
    db.select().from(schema.collectionArtworks).where(eq(schema.collectionArtworks.artworkId, id)),
    db.select().from(schema.skus).where(eq(schema.skus.artworkId, id)),
    db.select().from(schema.assets).where(eq(schema.assets.visibility, "public")).orderBy(desc(schema.assets.createdAt)).limit(200),
    db.select().from(schema.certificates).where(eq(schema.certificates.artworkId, id)).orderBy(desc(schema.certificates.version)),
  ]);
  const sku = skus[0];
  const [price] = sku ? await db.select().from(schema.skuPrices).where(and(eq(schema.skuPrices.skuId, sku.id), eq(schema.skuPrices.active, true))) : [];
  const [unit] = sku ? await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.skuId, sku.id)) : [];
  const canCommerce = can(user.roles, "commerce:price");
  return (
    <>
      <CmsHeader title={displayTitle(a)}>
        <span className="font-mono">{a.inventoryCode}</span> · <Badge tone={a.isPublic ? "ok" : "warn"}>{a.isPublic ? "pública" : "não pública"}</Badge>
        {a.isPublic && <> · <Link href={`/galeria/obras/${a.slug}`} target="_blank" className="underline">ver no site</Link></>}
        {a.importSource && <> · origem: {a.importSource}</>}
      </CmsHeader>
      <Flash searchParams={sp} />
      <div className="grid gap-8 xl:grid-cols-[1fr_380px]">
        <div>
          <Section title="Ficha">
            <ActionForm action={A.updateArtworkAction.bind(null, id)}>
              <Field label="Slug" name="slug" defaultValue={a.slug} required />
              <ArtworkFields a={a} />
              <Button>Salvar ficha</Button>
            </ActionForm>
          </Section>
          <Section title="Evidências por campo" description="Registre a fonte de cada informação. Dados não confirmados permanecem pendentes.">
            <ul className="mb-4 space-y-1 text-sm">
              {facts.map((f) => <li key={f.id}><strong>{f.field}</strong>: {f.value ?? "—"} · <Badge>{f.evidenceStatus}</Badge>{f.source && <> · {f.source}</>}</li>)}
            </ul>
            <ActionForm action={A.factAction.bind(null, id)} className="grid gap-3 md:grid-cols-4">
              <Field label="Campo" name="field" required />
              <Field label="Valor" name="value" />
              <Field label="Fonte" name="source" />
              <Select label="Situação" name="evidenceStatus" options={EVIDENCE} defaultValue="informed_by_artist" />
              <div className="md:col-span-4"><Button variant="secondary">Registrar evidência</Button></div>
            </ActionForm>
          </Section>
          <Section title="Imagens" description="Somente derivadas públicas aprovadas e com direitos liberados aparecem no site.">
            <ul className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {media.map(({ m, url, approved, rights }) => (
                <li key={m.id} className="rounded border border-line p-2 text-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {url && <img src={url} alt={m.alt ?? ""} className="mb-1 aspect-square w-full object-contain" />}
                  {m.role} · pos {m.position} {!approved && <Badge tone="warn">não aprovada</Badge>} {rights !== "cleared" && <Badge tone="warn">direitos</Badge>}
                  <form action={A.removeMediaAction.bind(null, id, m.id)}><button type="submit" className="text-red-700 underline">desvincular</button></form>
                </li>
              ))}
            </ul>
            <ActionForm action={A.mediaAction.bind(null, id)} className="grid gap-3 md:grid-cols-3">
              <Select label="Arquivo (biblioteca de mídia)" name="assetId" options={assets.map((x) => [x.id, x.originalFilename] as const)} />
              <Select label="Papel" name="role" options={[["front", "Frente"], ["back", "Verso"], ["detail", "Detalhe"], ["signature", "Assinatura"], ["scale", "Escala"], ["mockup", "Mockup (identificado)"]]} />
              <Field label="Posição" name="position" type="number" defaultValue={media.length} />
              <Field label="Texto alternativo" name="alt" />
              <Field label="Legenda" name="caption" />
              <div className="self-end"><Button variant="secondary" disabled={assets.length === 0}>Vincular imagem</Button></div>
            </ActionForm>
          </Section>
          <Section title="Detalhes (hotspots) para o modo de inspeção" description="Coordenadas normalizadas de 0 a 1 sobre a imagem principal.">
            <ul className="mb-4 text-sm">{hotspots.map((h) => <li key={h.id}>{h.caption} — x {h.x}, y {h.y}, w {h.w}, h {h.h}</li>)}</ul>
            <ActionForm action={A.hotspotAction.bind(null, id)} className="grid gap-3 md:grid-cols-5">
              {["x", "y", "w", "h"].map((k) => <Field key={k} label={k} name={k} type="number" step="0.001" min={0} max={1} required />)}
              <Field label="Legenda" name="caption" required />
              <div className="md:col-span-5"><Button variant="secondary">Adicionar detalhe</Button></div>
            </ActionForm>
          </Section>
        </div>
        <div>
          <Section title="Publicação">
            <ActionForm action={A.statusAction.bind(null, id)}>
              <Select label="Status de catalogação" name="status" defaultValue={a.status} options={[["draft", "Rascunho"], ["cataloged", "Catalogada"], ["reviewed", "Revisada"], ["published", "Publicada"], ["archived", "Arquivada"]]} />
              <Select label="Direitos" name="rightsStatus" defaultValue={a.rightsStatus} options={[["pending", "Pendentes"], ["cleared", "Liberados"], ["restricted", "Restritos"]]} />
              <Check name="isPublic" label="Visível no site" defaultChecked={a.isPublic} hint="Exige status Publicada e direitos Liberados (regra do banco)." />
              <Check name="featured" label="Obra em destaque (1º pavimento da galeria virtual)" defaultChecked={a.featured} hint="Só aparece se a obra também estiver visível no site." />
              <Field label="Ordem no destaque" name="featuredPosition" type="number" min={0} max={999} defaultValue={a.featuredPosition} hint="Menor número aparece primeiro na caminhada." />
              <Check name="showcase" label="Só apreciação (totem de acrílico na galeria virtual)" defaultChecked={a.showcase} hint="A obra aparece num totem premium, sem preço nem compra. Bloqueia ofertas de venda." />
              <Button>Atualizar</Button>
            </ActionForm>
          </Section>
          <Section title="Coleções">
            <ul className="mb-3 text-sm">{links.map((l) => <li key={l.collectionId}>{cols.find((c) => c.id === l.collectionId)?.title} {l.nucleus && `· ${l.nucleus}`} · pos {l.position}</li>)}</ul>
            {cols.length > 0 ? (
              <ActionForm action={A.collectionLinkAction.bind(null, id)}>
                <Select label="Coleção" name="collectionId" options={cols.map((c) => [c.id, c.title] as const)} />
                <Field label="Núcleo curatorial" name="nucleus" />
                <Field label="Posição" name="position" type="number" defaultValue={0} />
                <Button variant="secondary">Vincular</Button>
              </ActionForm>
            ) : <p className="text-sm text-muted">Crie uma coleção primeiro.</p>}
          </Section>
          {canCommerce && (
            <Section title="Oferta comercial" description="Preço, medidas, condição e direitos exigem validação humana antes da venda.">
              {!sku ? (
                <ActionForm action={A.createSkuAction.bind(null, id)}><Button variant="secondary">Criar oferta de original 1/1</Button></ActionForm>
              ) : (
                <div className="space-y-5">
                  <p className="text-sm">SKU <span className="font-mono">{sku.code}</span> · unidade: <Badge tone={unit?.state === "available" ? "ok" : "warn"}>{unit?.state ?? "—"}</Badge></p>
                  <p className="text-sm">Preço vigente: {price ? formatMoney(Number(price.amountMinor)) : "não definido"}</p>
                  <ActionForm action={A.priceAction.bind(null, sku.id)} className="space-y-2">
                    <Field label="Novo preço (R$)" name="priceBRL" inputMode="decimal" required placeholder="1.500,00" />
                    <Check name="confirm" label="Confirmo a alteração de preço" />
                    <Button variant="secondary">Atualizar preço</Button>
                  </ActionForm>
                  <ActionForm action={A.saleFlagsAction.bind(null, sku.id)} className="space-y-2 border-t border-line pt-4">
                    <Check name="active" label="Oferta ativa" defaultChecked={sku.active} />
                    <Check name="inquiryOnly" label="Somente sob consulta" defaultChecked={sku.inquiryOnly} />
                    <Check name="saleApproved" label="Venda aprovada" defaultChecked={sku.saleApproved} />
                    <Check name="confirmChecklist" label="Preço, medidas, condição e direitos validados" />
                    <Button variant="secondary">Salvar oferta</Button>
                  </ActionForm>
                </div>
              )}
            </Section>
          )}
          {can(user.roles, "commerce:certify") && (
            <Section title="Certificado de autoria" description="Registro e verificação pública (P0). PDF assinado é P1.">
              <ul className="mb-3 text-sm">{certs.map((c) => <li key={c.id}><Link href={`/galeria/certificados/${c.code}`} target="_blank" className="font-mono underline">{c.code}</Link> v{c.version} · {c.status}</li>)}</ul>
              <ActionForm action={A.certificateAction.bind(null, id)} confirm="Registrar certificado? Uma versão válida anterior será marcada como substituída.">
                <Check name="authorSigned" label="O autor aprovou a ficha e assinou o certificado" />
                <Button variant="secondary">Registrar certificado</Button>
              </ActionForm>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
