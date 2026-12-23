import { Suspense } from "react";
import { Container, Loading } from "@/components/ui/States";
import { VisitaFloor } from "@/components/visita/VisitaFloor";

type Props = { params: Promise<{ colecao: string; sala?: string[] }> };

/** Sala 1 em /visita/colecoes/<coleção>; as seguintes em /visita/colecoes/<coleção>/<n>. */
const roomOf = (sala?: string[]) => (!sala?.length ? 1 : sala.length === 1 && /^\d+$/.test(sala[0]) ? Number(sala[0]) : NaN);

export async function generateMetadata({ params }: Props) {
  const { colecao, sala } = await params;
  const room = roomOf(sala);
  return {
    title: `Sala da coleção · Galeria virtual`,
    description: "Mezanino da galeria virtual: caminhe pela sala de uma coleção de Marcio Vitale.",
    alternates: { canonical: room > 1 ? `/visita/colecoes/${colecao}/${room}` : `/visita/colecoes/${colecao}` },
  };
}

async function Room({ params }: Props) {
  const { colecao, sala } = await params;
  return <VisitaFloor slug="colecao" collection={{ slug: colecao, room: roomOf(sala) }} />;
}

export default function VisitaColecao(props: Props) {
  return (
    <Suspense fallback={<Container><Loading /></Container>}>
      <Room {...props} />
    </Suspense>
  );
}
