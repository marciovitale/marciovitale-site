import Link from "next/link";
import { Suspense } from "react";
import { Container, EmptyState, Loading, PageHeader } from "@/components/ui/States";
import { verticalByKey } from "@/modules/content/verticals";
import { listNetworks, type Network, type NetworkPost } from "@/modules/social/queries";
import { formatDate } from "@/lib/site";
import { providerLabel } from "@/modules/social/providers";
import { NewsletterForm } from "@/components/editorial/NewsletterForm";
import { SocialEmbed } from "@/components/social/SocialEmbed";

const v = verticalByKey("nas-redes")!;
export const metadata = { title: v.title, description: v.description, alternates: { canonical: v.path } };

/** Publicações escolhidas visíveis de início; o resto abre em "Mais publicações". */
const FIRST = 6;

const titleOf = (p: NetworkPost) => p.caption ?? new URL(p.url).pathname.split("/").filter(Boolean).at(-1);

/** Leitura na revista do site, quando o texto está lá, e na rede de origem. */
function ReadLinks({ url, magazine, label, title }: { url: string; magazine: string | null; label: string; title?: string }) {
  return (
    <p className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-4 text-sm text-navy">
      {magazine && <Link href={magazine} className="font-medium underline underline-offset-4">Ler na revista<span className="sr-only">: {title}</span></Link>}
      <a href={url} rel="noopener noreferrer" target="_blank" className="underline underline-offset-4">Ler no {label}<span className="sr-only">: {title}</span> ↗</a>
    </p>
  );
}

function Posts({ network, posts }: { network: Network; posts: NetworkPost[] }) {
  const label = providerLabel(network.provider);
  return (
    // No celular as publicações passam para o lado; em telas maiores, grade.
    <ul className="-mx-5 flex snap-x scroll-px-5 items-start gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-3">
      {posts.map((p, i) => (
        <li key={p.id} className="w-[85%] min-w-0 shrink-0 snap-start md:w-auto">
          {p.embed ? (
            <>
              <SocialEmbed provider={network.provider} src={p.embed} title={p.caption ?? `Publicação ${i + 1} no ${label}`} />
              {p.caption && <p className="mt-2 text-sm text-muted">{p.caption}</p>}
            </>
          ) : (
            <div className="rounded border border-line bg-surface p-6">
              <h3 className="break-words text-xl text-navy">{titleOf(p)}</h3>
              <ReadLinks url={p.url} magazine={p.magazine} label={label} title={titleOf(p)} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Textos do Substack, com capa e resumo; a leitura é lá. */
function Articles({ network, articles }: { network: Network; articles: Network["articles"] }) {
  return (
    <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {articles.map((a) => (
        <li key={a.url}>
          <article className="flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element -- capa servida pelo próprio Substack */}
            {a.image && <img src={a.image} alt="" loading="lazy" className="aspect-[3/2] w-full object-cover" />}
            <div className="flex flex-1 flex-col p-6">
              <h3 className="text-2xl text-navy">{a.title}</h3>
              {a.summary && <p className="mt-2 text-ink/80">{a.summary}</p>}
              {a.date && <p className="mt-3 text-sm text-muted">{formatDate(a.date)}</p>}
              <ReadLinks url={a.url} magazine={a.magazine} label={providerLabel(network.provider)} title={a.title} />
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

function NetworkSection({ network: n }: { network: Network }) {
  const label = providerLabel(n.provider);
  const more = n.posts.slice(FIRST);
  return (
    <section id={n.provider} aria-labelledby={`${n.id}-t`} className="scroll-mt-28 border-t border-line pt-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${n.id}-t`} className="text-3xl text-navy">{label}</h2>
          <p className="text-muted">{n.handle}</p>
        </div>
        <a href={n.url} rel="noopener noreferrer me" target="_blank" className="text-navy underline underline-offset-4">Abrir perfil no {label} ↗</a>
      </div>
      {n.feed && <div className="max-w-3xl"><SocialEmbed provider={n.provider} src={n.feed} title={`Publicações recentes de ${n.handle} no ${label}`} /></div>}
      {n.articles.length > 0 && <Articles network={n} articles={n.articles} />}
      {n.posts.length > 0 && <div className={n.feed || n.articles.length ? "mt-8" : ""}><Posts network={n} posts={n.posts.slice(0, FIRST)} /></div>}
      {more.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-navy underline underline-offset-4">Mais publicações ({more.length})</summary>
          <div className="mt-6"><Posts network={n} posts={more} /></div>
        </details>
      )}
      {!n.feed && n.articles.length === 0 && n.posts.length === 0 && <p className="text-muted">As publicações desta rede ficam no perfil.</p>}
    </section>
  );
}

async function Networks() {
  const networks = await listNetworks();
  if (networks.length === 0) return <EmptyState title="Canais em confirmação">Os perfis oficiais serão listados aqui assim que forem confirmados.</EmptyState>;
  return (
    <>
      <nav aria-label="Redes nesta página" className="mb-12">
        <ul className="flex flex-wrap gap-3">
          {networks.map((n) => (
            <li key={n.id}><a href={`#${n.provider}`} className="inline-block rounded border border-line bg-surface px-4 py-2 text-navy hover:border-navy">{providerLabel(n.provider)}</a></li>
          ))}
        </ul>
      </nav>
      <div className="space-y-16">{networks.map((n) => <NetworkSection key={n.id} network={n} />)}</div>
    </>
  );
}

export default function Page() {
  return (
    <Container className="py-16 md:py-24">
      <PageHeader eyebrow={v.code} title={v.title} intro={v.description} />
      <Suspense fallback={<Loading />}>
        <Networks />
      </Suspense>
      <section className="mt-16 max-w-xl">
        <NewsletterForm showTopics />
      </section>
    </Container>
  );
}
