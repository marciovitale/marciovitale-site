import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { verticalByKey } from "@/modules/content/verticals";
import { listPublicSocialAccounts } from "@/modules/social/queries";
import { providerLabel } from "@/modules/social/providers";
import { NewsletterForm } from "@/components/editorial/NewsletterForm";

const v = verticalByKey("nas-redes")!;
export const metadata = { title: v.title, description: v.description, alternates: { canonical: v.path } };

async function Channels() {
  const accounts = await listPublicSocialAccounts();
  if (accounts.length === 0) return <EmptyState title="Canais em confirmação">Os perfis oficiais serão listados aqui assim que forem confirmados.</EmptyState>;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {accounts.map((a) => (
        <li key={a.id}>
          <a href={a.url} rel="noopener noreferrer me" target="_blank" className="flex h-full flex-col rounded border border-line bg-surface p-6 hover:border-navy">
            <span className="text-sm uppercase tracking-widest text-muted">{providerLabel(a.provider)}</span>
            <span className="mt-2 font-display text-2xl text-navy">{a.handle}</span>
            <span className="mt-4 text-sm text-navy">Abrir perfil ↗</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow={v.code} title={v.title} intro={v.description} />
      <Suspense fallback={<Loading />}>
        <Channels />
      </Suspense>
      <section className="mt-16 max-w-xl">
        <NewsletterForm showTopics />
      </section>
    </Container>
  );
}
