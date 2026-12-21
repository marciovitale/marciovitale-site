import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs, Container, Loading } from "@/components/ui/States";
import { getPublicArtwork, resolveArtworkRedirect } from "@/modules/art/queries";
import { AVAILABILITY_LABEL, formatDimensions } from "@/modules/art/display";
import { ArtViewer } from "@/components/art/ArtViewer";
import { AddToCart } from "@/components/commerce/AddToCart";
import { formatMoney } from "@/lib/money";
import { absoluteUrl } from "@/lib/site";
import { Narration } from "@/components/narration/Narration";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const a = await getPublicArtwork(slug);
  if (!a) {
    const current = await resolveArtworkRedirect(slug);
    if (current) permanentRedirect(`/galeria/obras/${current}`);
    return { title: "Obra não encontrada" };
  }
  const img = a.images[0];
  return {
    title: a.title,
    description: a.narrativeShort ?? `${a.title}, obra de ${a.artist}.`,
    alternates: { canonical: `/galeria/obras/${a.slug}` },
    openGraph: img ? { images: [{ url: img.url, alt: img.alt }] } : undefined,
  };
}

async function Artwork({ params }: Props) {
  const { slug } = await params;
  const a = await getPublicArtwork(slug);
  if (!a) {
    const current = await resolveArtworkRedirect(slug);
    if (current) permanentRedirect(`/galeria/obras/${current}`);
    notFound();
  }
  const front = a.images.find((i) => i.role === "front") ?? a.images[0];
  const others = a.images.filter((i) => i !== front);
  const dims = formatDimensions(a.widthMm, a.heightMm);
  const facts: [string, string | null][] = [
    ["Artista", a.artist],
    ["Data", a.creationDate ?? (a.creationYear ? String(a.creationYear) : null)],
    ["Técnica", a.medium],
    ["Suporte", [a.support, a.grammage].filter(Boolean).join(", ") || null],
    ["Dimensões", dims],
    ["Assinatura", a.signature],
    ["Inventário", a.inventoryCode],
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    name: a.title,
    creator: { "@type": "Person", name: a.artist },
    artMedium: a.medium ?? undefined,
    image: front?.url,
    url: absoluteUrl(`/galeria/obras/${a.slug}`),
  };
  return (
    <Container className="py-10 md:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Breadcrumbs items={[{ href: "/galeria", label: "Galeria" }, ...(a.collections[0] ? [{ href: `/galeria/colecoes/${a.collections[0].slug}`, label: a.collections[0].title }] : []), { label: a.title }]} />
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <div className="art-frame">
            <div className="art-mat min-h-[40vh]">
              {front ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={front.url} alt={front.alt} width={front.width ?? undefined} height={front.height ?? undefined} className="max-h-[75vh]" />
              ) : (
                <p className="text-muted">Imagem em preparação</p>
              )}
            </div>
          </div>
          {front && <div className="mt-5"><ArtViewer image={front} hotspots={a.hotspots} title={a.title} /></div>}
          {others.length > 0 && (
            <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4" aria-label="Outras imagens">
              {others.map((img) => (
                <li key={img.url}>
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt={img.alt} loading="lazy" className="w-full border border-line bg-surface object-contain" />
                    {img.caption && <figcaption className="mt-1 text-xs text-muted">{img.caption}</figcaption>}
                  </figure>
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="lg:col-span-4">
          <h1 className="text-4xl text-navy">{a.title}</h1>
          {a.narrativeShort && <p className="mt-4 text-lg text-ink/80">{a.narrativeShort}</p>}
          {(a.narrativeShort || a.narrativeLong) && <Narration text={[`${a.title}.`, a.narrativeShort, a.narrativeLong].filter(Boolean).join("\n\n")} label="Ouvir sobre a obra" />}
          <dl className="mt-8 divide-y divide-line border-y border-line text-sm">
            {facts.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-2 py-2.5"><dt className="text-muted">{k}</dt><dd className="col-span-2">{v}</dd></div>
            ))}
          </dl>
          <div className="mt-8 rounded border border-line bg-surface p-5">
            <p className="text-sm text-muted">Situação</p>
            <p className="font-display text-2xl text-navy">{AVAILABILITY_LABEL[a.availability]}</p>
            {a.availability === "available" && a.sku?.priceMinor != null && (
              <>
                <p className="mt-2 text-xl">{formatMoney(a.sku.priceMinor, a.sku.currency)}</p>
                <p className="mb-4 text-xs text-muted">Original único. Envio calculado antes do pagamento.</p>
                <AddToCart skuId={a.sku.id} />
              </>
            )}
            {(a.availability === "inquiry_only" || a.availability === "reserved") && (
              <Link href={`/contato?assunto=${encodeURIComponent(`Interesse na obra ${a.title} (${a.inventoryCode})`)}&tipo=galeria`} className="mt-4 inline-block rounded bg-navy px-5 py-2.5 text-white">Consultar sobre esta obra</Link>
            )}
          </div>
          {a.narrativeLong && <div className="prose-mv mt-8 whitespace-pre-line">{a.narrativeLong}</div>}
        </aside>
      </div>
    </Container>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Container className="py-24"><Loading /></Container>}>
      <Artwork {...props} />
    </Suspense>
  );
}
