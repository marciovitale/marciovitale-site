import { Suspense } from "react";
import { Container, Loading } from "@/components/ui/States";
import { VisitaFloor } from "@/components/visita/VisitaFloor";

export const metadata = {
  title: "Galeria virtual",
  description: "Caminhe pela galeria Marcio Vitale em primeira pessoa: obras em destaque, música, palavras, gestão e eventos, um pavimento por seção.",
  alternates: { canonical: "/visita" },
};

export default function Visita() {
  return (
    <Suspense fallback={<Container><Loading /></Container>}>
      <VisitaFloor slug="terreo" />
    </Suspense>
  );
}
