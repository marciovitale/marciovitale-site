import Link from "next/link";
import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { listPublicArtworks, listPublicCollections } from "@/modules/art/queries";
import { ArtworkCard } from "@/components/art/ArtworkCard";
import { AVAILABILITY_LABEL } from "@/modules/art/display";

export const metadata = { title: "Galeria", description: "Acervo de obras de Marcio Vitale: coleções, originais e disponibilidade.", alternates: { canonical: "/galeria" } };

type SP = Promise<Record<string, string | string[] | undefined>>;

const TECHNIQUES = [
  ["digital-ipad", "Digital (iPad)"],
  ["nanquim", "Nanquim preto"],
  ["marcador", "Marcadores coloridos"],
] as const;

async function Grid({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filter = { collection: one("colecao"), technique: one("tecnica"), availability: one("disponibilidade") };
  const [arts, cols] = await Promise.all([listPublicArtworks(filter), listPublicCollections()]);
  return (
    <>
      {cols.length > 0 && (
        <section aria-labelledby="colecoes" className="mb-14">
          <h2 id="colecoes" className="mb-5 text-2xl text-navy">Coleções</h2>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cols.map((c) => (
              <li key={c.id}>
                <Link href={`/galeria/colecoes/${c.slug}`} className="block rounded border border-line bg-surface p-6 hover:border-navy">
                  <span className="font-display text-2xl text-navy">{c.title}</span>
                  {c.summary && <span className="mt-2 block text-ink/75">{c.summary}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <form method="get" className="mb-10 flex flex-wrap items-end gap-4 rounded border border-line bg-surface p-4" aria-label="Filtrar obras">
        <label className="text-sm">Coleção
          <select name="colecao" defaultValue={filter.collection ?? ""} className="mt-1 block rounded border border-line px-2 py-1.5">
            <option value="">Todas</option>
            {cols.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}
          </select>
        </label>
        <label className="text-sm">Técnica
          <select name="tecnica" defaultValue={filter.technique ?? ""} className="mt-1 block rounded border border-line px-2 py-1.5">
            <option value="">Todas</option>
            {TECHNIQUES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm">Disponibilidade
          <select name="disponibilidade" defaultValue={filter.availability ?? ""} className="mt-1 block rounded border border-line px-2 py-1.5">
            <option value="">Todas</option>
            {Object.entries(AVAILABILITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <button type="submit" className="rounded bg-navy px-4 py-2 text-sm text-white">Filtrar</button>
        <Link href="/galeria" className="text-sm text-navy underline">Limpar</Link>
      </form>
      {arts.length > 0 ? (
        <>
          <p className="mb-6 text-sm text-muted" role="status">{arts.length} obra(s)</p>
          <div className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">{arts.map((a) => <ArtworkCard key={a.id} art={a} />)}</div>
        </>
      ) : (
        <EmptyState title="Acervo em catalogação">As obras estão sendo catalogadas e revisadas pelo artista antes da publicação.</EmptyState>
      )}
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow="Galeria" title="Acervo" intro="Obras originais de Marcio Vitale. Visibilidade e venda são independentes: obras vendidas e de acervo permanecem visíveis, com a situação indicada." />
      <Suspense fallback={<Loading />}>
        <Grid searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
