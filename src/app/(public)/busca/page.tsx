import Link from "next/link";
import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { search } from "@/modules/search/service";
import { VERTICALS, verticalByKey } from "@/modules/content/verticals";

export const metadata = { title: "Buscar", robots: { index: false } };

type SP = Promise<{ q?: string; vertical?: string }>;

async function Results({ searchParams }: { searchParams: SP }) {
  const { q = "", vertical } = await searchParams;
  const v = vertical && verticalByKey(vertical) ? vertical : undefined;
  const hits = q ? await search(q, v) : [];
  return (
    <>
      <form role="search" method="get" className="mb-10 flex flex-wrap gap-3">
        <label htmlFor="q" className="sr-only">Termo de busca</label>
        <input id="q" name="q" type="search" defaultValue={q} maxLength={120} placeholder="Obras, textos, músicas…" className="min-w-0 flex-1 rounded border border-line px-4 py-3 text-lg" />
        <label htmlFor="vertical" className="sr-only">Seção</label>
        <select id="vertical" name="vertical" defaultValue={v ?? ""} className="rounded border border-line px-3">
          <option value="">Todas as seções</option>
          {VERTICALS.filter((x) => x.key !== "nas-redes").map((x) => <option key={x.key} value={x.key}>{x.title}</option>)}
        </select>
        <button type="submit" className="rounded bg-navy px-6 text-white">Buscar</button>
      </form>
      {q && (hits.length === 0 ? (
        <EmptyState title="Nada encontrado">Tente outros termos.</EmptyState>
      ) : (
        <ol className="space-y-6" aria-label="Resultados">
          {hits.map((h) => (
            <li key={h.url} className="border-t border-line pt-4">
              <p className="text-xs uppercase tracking-widest text-muted">{verticalByKey(h.vertical ?? "")?.title ?? (h.entityType === "artwork" ? "Galeria" : "")}</p>
              <Link href={h.url} className="font-display text-2xl text-navy hover:underline">{h.title}</Link>
              {h.summary && <p className="text-ink/75">{h.summary}</p>}
            </li>
          ))}
        </ol>
      ))}
    </>
  );
}

export default function Page(props: { searchParams: SP }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Buscar" />
      <Suspense fallback={<Loading />}><Results {...props} /></Suspense>
    </Container>
  );
}
