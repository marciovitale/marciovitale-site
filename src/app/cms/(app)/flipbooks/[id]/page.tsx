import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { can } from "@/lib/auth/rbac";
import { pageUser } from "@/lib/cms/page-guard";
import { CmsHeader, Flash } from "@/components/cms/ui";
import { artworkSources, hasPendingChanges, imageSources } from "@/modules/art/flipbooks";
import { FlipbookEditor } from "../FlipbookEditor";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> };

async function Editor({ params, searchParams }: Props) {
  const user = await pageUser("art:write");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ f: schema.flipbooks, c: schema.collections }).from(schema.flipbooks).innerJoin(schema.collections, eq(schema.collections.id, schema.flipbooks.collectionId)).where(eq(schema.flipbooks.id, id));
  if (!row) notFound();
  const { f, c } = row;
  const [works, images, collections, links] = await Promise.all([
    artworkSources(),
    imageSources(),
    db.select({ id: schema.collections.id, title: schema.collections.title }).from(schema.collections).orderBy(asc(schema.collections.sort)),
    db.select({ collectionId: schema.collectionArtworks.collectionId, artworkId: schema.collectionArtworks.artworkId }).from(schema.collectionArtworks).orderBy(asc(schema.collectionArtworks.position)),
  ]);
  return (
    <>
      <CmsHeader title={f.title}>
        Coleção <Link href={`/cms/colecoes/${c.id}`} className="underline">{c.title}</Link>
        {c.isPublic && <> · <Link href={`/galeria/colecoes/${c.slug}`} target="_blank" className="underline">ver no site</Link></>}
      </CmsHeader>
      <Flash searchParams={sp} />
      <FlipbookEditor
        id={f.id}
        initial={{ title: f.title, sort: f.sort, pages: f.draftPages }}
        released={f.published !== null}
        pending={hasPendingChanges(f)}
        canRelease={can(user.roles, "art:publish")}
        collection={{ id: c.id, isPublic: c.isPublic }}
        works={works}
        images={images}
        collections={collections.map((col) => ({ ...col, artworkIds: links.filter((l) => l.collectionId === col.id).map((l) => l.artworkId) }))}
      />
    </>
  );
}

export default function Page(props: Props) {
  return <Suspense fallback={<p>Carregando…</p>}><Editor {...props} /></Suspense>;
}
