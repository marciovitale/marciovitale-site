import { Container, PageHeader } from "@/components/ui/States";
import { NewsletterForm } from "@/components/editorial/NewsletterForm";

export const metadata = { title: "Newsletter", alternates: { canonical: "/newsletter" } };

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader title="Newsletter" intro="Novas obras, músicas, textos e eventos. Confirmação por e-mail e cancelamento a qualquer momento." />
      <div className="max-w-xl"><NewsletterForm showTopics /></div>
    </Container>
  );
}
