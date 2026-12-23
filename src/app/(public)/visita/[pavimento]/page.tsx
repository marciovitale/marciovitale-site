import { Suspense } from "react";
import { Container, Loading } from "@/components/ui/States";
import { VisitaFloor } from "@/components/visita/VisitaFloor";
import { FLOORS } from "@/modules/visita/floors";

type Props = { params: Promise<{ pavimento: string }> };

export function generateStaticParams() {
  return FLOORS.filter((f) => f.slug !== "terreo" && f.slug !== "colecoes").map((f) => ({ pavimento: f.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { pavimento } = await params;
  const f = FLOORS.find((x) => x.slug === pavimento);
  if (!f) return { title: "Pavimento não encontrado" };
  return { title: `${f.title} · Galeria virtual`, description: `${f.name} da galeria virtual: ${f.sub}.`, alternates: { canonical: `/visita/${f.slug}` } };
}

async function Floor({ params }: Props) {
  return <VisitaFloor slug={(await params).pavimento} />;
}

export default function VisitaPavimento(props: Props) {
  return (
    <Suspense fallback={<Container><Loading /></Container>}>
      <Floor {...props} />
    </Suspense>
  );
}
