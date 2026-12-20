import Link from "next/link";
import type { PublicArtwork } from "@/modules/art/queries";
import { AVAILABILITY_LABEL } from "@/modules/art/display";
import { formatMoney } from "@/lib/money";

export function ArtworkCard({ art }: { art: PublicArtwork }) {
  const img = art.images.find((i) => i.role === "front") ?? art.images[0];
  return (
    <article className="group">
      <Link href={`/galeria/obras/${art.slug}`} className="block">
        <div className="art-frame transition group-hover:shadow-2xl">
          <div className="art-mat aspect-[4/3]">
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={img.url} alt={img.alt} width={img.width ?? undefined} height={img.height ?? undefined} loading="lazy" className="max-h-full" />
            ) : (
              <span className="text-sm text-muted">Imagem em preparação</span>
            )}
          </div>
        </div>
        <h3 className="mt-4 text-xl text-navy group-hover:underline">{art.title}</h3>
      </Link>
      <p className="text-sm text-muted">
        {[art.medium, art.creationYear].filter(Boolean).join(" · ")}
      </p>
      <p className="mt-1 text-sm">
        <span className={art.availability === "available" ? "text-navy font-medium" : "text-muted"}>{AVAILABILITY_LABEL[art.availability]}</span>
        {art.sku?.priceMinor != null && art.availability === "available" && <> · {formatMoney(art.sku.priceMinor, art.sku.currency)}</>}
      </p>
    </article>
  );
}
