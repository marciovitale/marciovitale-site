import { Suspense } from "react";
import { MagazineCard } from "@/components/revista/MagazineShelf";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { listEditions } from "@/modules/revista/queries";
import { MAGAZINE } from "@/modules/revista/types";

const description = "A newsletter de Marcio Vitale sobre inteligência artificial, trabalho e transformação, em formato de revista para folhear. Aqui também estão os artigos dele.";
export const metadata = { title: `Revista ${MAGAZINE}`, description, alternates: { canonical: "/revista" } };

async function Shelf() {
  const editions = await listEditions();
  if (!editions.length) return <EmptyState title="Nenhuma edição por aqui agora">Volte em breve para folhear a próxima.</EmptyState>;
  const shelves = [
    { id: "edicoes", title: "Edições", items: editions.filter((e) => e.kind === "edicao") },
    { id: "artigos", title: "Artigos", items: editions.filter((e) => e.kind === "artigo") },
  ].filter((s) => s.items.length);
  return (
    <div className="space-y-20">
      {shelves.map((s) => (
        <section key={s.id} aria-labelledby={s.id}>
          <h2 id={s.id} className="mb-8 border-t border-line pt-6 text-3xl text-navy">{s.title}</h2>
          <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {s.items.map((e) => <li key={e.slug}><MagazineCard edition={e} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title={`Revista ${MAGAZINE}`} intro={description} />
      <Suspense fallback={<Loading />}><Shelf /></Suspense>
    </Container>
  );
}
