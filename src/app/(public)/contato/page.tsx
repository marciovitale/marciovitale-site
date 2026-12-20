import { Suspense } from "react";
import { Container, Loading, PageHeader } from "@/components/ui/States";
import { ContactForm } from "@/components/editorial/ContactForm";

export const metadata = { title: "Contato", description: "Fale com Marcio Vitale: galeria, imprensa, palestras, mentoria e projetos.", alternates: { canonical: "/contato" } };

async function Form({ searchParams }: { searchParams: Promise<{ assunto?: string; tipo?: string }> }) {
  const sp = await searchParams;
  return <ContactForm defaultSubject={sp.assunto?.slice(0, 200)} defaultKind={sp.tipo} />;
}

export default function Page(props: { searchParams: Promise<{ assunto?: string; tipo?: string }> }) {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Contato" intro="Galeria e aquisição de obras, imprensa, palestras, mentoria ou projetos." />
      <Suspense fallback={<Loading />}><Form {...props} /></Suspense>
    </Container>
  );
}
