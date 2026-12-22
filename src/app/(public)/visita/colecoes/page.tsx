import { Suspense } from "react";
import { Container, Loading } from "@/components/ui/States";
import { VisitaFloor } from "@/components/visita/VisitaFloor";

export const metadata = {
  title: "Coleções · Galeria virtual",
  description: "Mezanino da galeria virtual: escolha a coleção que quer visitar. Cada coleção tem a sua sala.",
  alternates: { canonical: "/visita/colecoes" },
};

export default function VisitaColecoes() {
  return (
    <Suspense fallback={<Container><Loading /></Container>}>
      <VisitaFloor slug="colecoes" />
    </Suspense>
  );
}
