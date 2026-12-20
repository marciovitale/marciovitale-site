import Link from "next/link";
import { Suspense } from "react";
import { VerticalIndex } from "@/components/editorial/VerticalPages";
import { Container, Loading } from "@/components/ui/States";
import { verticalByKey } from "@/modules/content/verticals";
import { listPublicCollections } from "@/modules/art/queries";

const v = verticalByKey("design-ilustracao")!;
export const metadata = { title: v.title, description: v.description, alternates: { canonical: v.path } };

async function Collections() {
  const cols = await listPublicCollections();
  return (
    <section aria-labelledby="colecoes" className="mb-16">
      <h2 id="colecoes" className="mb-6 text-2xl text-navy">Coleções e técnicas</h2>
      <p className="mb-6 max-w-3xl text-ink/80">
        Desenho digital no iPad e técnicas manuais com nanquim preto, marcadores coloridos e papel. Esferas, circuitos, conduítes, formas geométricas e organismos imaginários compõem parte do vocabulário.
      </p>
      {cols.length > 0 && (
        <ul className="mb-6 grid gap-4 md:grid-cols-2">
          {cols.map((c) => (
            <li key={c.id} className="rounded border border-line bg-surface p-6">
              <Link href={`/galeria/colecoes/${c.slug}`} className="font-display text-2xl text-navy hover:underline">{c.title}</Link>
              {c.summary && <p className="mt-2 text-ink/75">{c.summary}</p>}
            </li>
          ))}
        </ul>
      )}
      <Link href="/galeria" className="rounded bg-navy px-5 py-2.5 text-white">Visite a galeria</Link>
    </section>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <VerticalIndex vertical="design-ilustracao">
        <Collections />
      </VerticalIndex>
    </Suspense>
  );
}
