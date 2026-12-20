import Link from "next/link";
import { CONTENT_TYPE_LABEL, type ContentType } from "@/modules/content/verticals";
import { formatDate } from "@/lib/site";
import type { PublicContent } from "@/modules/content/queries";
import { publicPathFor } from "@/modules/content/paths";

export function VerticalCard({ code, title, description, href, index }: { code: string; title: string; description: string; href: string; index: number }) {
  return (
    <Link href={href} className="group flex h-full flex-col justify-between rounded-sm border border-line bg-surface p-7 transition hover:-translate-y-0.5 hover:border-navy hover:shadow-lg">
      <div>
        <p className="font-display text-sm text-muted" aria-hidden>{String(index + 1).padStart(2, "0")} · {code}</p>
        <h3 className="mt-6 text-2xl text-navy md:text-3xl">{title}</h3>
        <p className="mt-3 text-ink/75">{description}</p>
      </div>
      <span className="mt-8 text-sm font-medium text-navy group-hover:underline">Explorar <span aria-hidden>→</span></span>
    </Link>
  );
}

export function EditorialCard({ item }: { item: PublicContent }) {
  return (
    <article className="flex h-full flex-col border-t border-ink/80 pt-4">
      <p className="text-xs uppercase tracking-widest text-muted">
        {CONTENT_TYPE_LABEL[item.type as ContentType] ?? item.type}
        {item.publishedAt && <> · <time dateTime={new Date(item.publishedAt).toISOString()}>{formatDate(item.publishedAt)}</time></>}
      </p>
      <h3 className="mt-2 text-2xl">
        <Link href={publicPathFor(item)} className="text-navy hover:underline">{item.title}</Link>
      </h3>
      {item.summary && <p className="mt-2 text-ink/75">{item.summary}</p>}
    </article>
  );
}
