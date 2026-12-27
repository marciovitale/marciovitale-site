import { Suspense } from "react";
import { MagazineCard } from "@/components/revista/MagazineShelf";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { listEditions } from "@/modules/revista/queries";
import { MAGAZINE } from "@/modules/revista/types";

const description = "A newsletter de Marcio Vitale sobre inteligência artificial, trabalho e transformação, em formato de revista para folhear.";
export const metadata = { title: `Revista ${MAGAZINE}`, description, alternates: { canonical: "/revista" } };

async function Shelf() {
  const editions = await listEditions();
  if (!editions.length) return <EmptyState title="Nenhuma edição por aqui agora">Volte em breve para folhear a próxima.</EmptyState>;
  return (
    <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
      {editions.map((e) => <li key={e.slug}><MagazineCard edition={e} /></li>)}
    </ul>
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
