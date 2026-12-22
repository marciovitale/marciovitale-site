import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, CmsHeader, Flash, Section } from "@/components/cms/ui";
import { displayTitle } from "@/modules/art/display";
import { CollectionFields } from "../CollectionFields";
import { updateCollection } from "../actions";

async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await pageUser("art:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [c] = await db.select().from(schema.collections).where(eq(schema.collections.id, id));
  if (!c) notFound();
  const [assets, arts, books] = await Promise.all([
    db.select({ id: schema.assets.id, originalFilename: schema.assets.originalFilename }).from(schema.assets).where(eq(schema.assets.visibility, "public")),
    db.select({ a: schema.artworks, l: schema.collectionArtworks }).from(schema.collectionArtworks).innerJoin(schema.artworks, eq(schema.artworks.id, schema.collectionArtworks.artworkId)).where(eq(schema.collectionArtworks.collectionId, id)).orderBy(asc(schema.collectionArtworks.position)),
    db.select({ id: schema.flipbooks.id, title: schema.flipbooks.title, publishedAt: schema.flipbooks.publishedAt }).from(schema.flipbooks).where(eq(schema.flipbooks.collectionId, id)).orderBy(asc(schema.flipbooks.sort), asc(schema.flipbooks.createdAt)),
  ]);
  return (
    <>
      <CmsHeader title={c.title}>{c.isPublic && <Link href={`/galeria/colecoes/${c.slug}`} target="_blank" className="underline">ver no site</Link>}</CmsHeader>
      <Flash searchParams={sp} />
      <ActionForm action={updateCollection.bind(null, id)} className="mb-8 max-w-3xl space-y-4"><CollectionFields c={c} assets={assets} /><Button>Salvar</Button></ActionForm>
      <Section title={`Flipbooks (${books.length})`} description="Cada flipbook é montado e liberado separadamente da coleção.">
        <ul className="mb-3 space-y-1 text-sm">
          {books.map((b) => <li key={b.id}><Link href={`/cms/flipbooks/${b.id}`} className="underline">{b.title}</Link> · {b.publishedAt ? "liberado" : "não liberado"}</li>)}
        </ul>
        <Link href={`/cms/flipbooks/novo?colecao=${id}`} className="text-sm text-navy underline">Montar novo flipbook</Link>
      </Section>
      <Section title={`Obras (${arts.length})`} description="Vincule obras pela ficha de cada obra no Acervo.">
        <ol className="space-y-1 text-sm">
          {arts.map(({ a, l }) => <li key={a.id}>{l.position}. <Link href={`/cms/acervo/${a.id}`} className="underline">{displayTitle(a)}</Link> {l.nucleus && `· ${l.nucleus}`} {!a.isPublic && "· (não pública)"}</li>)}
        </ol>
      </Section>
    </>
  );
}

export default function Page(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
