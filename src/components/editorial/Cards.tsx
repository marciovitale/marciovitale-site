import Link from "next/link";
import { CONTENT_TYPE_LABEL, type ContentType } from "@/modules/content/verticals";
import { formatDate } from "@/lib/site";
import type { PublicContent } from "@/modules/content/queries";
import { publicPathFor } from "@/modules/content/paths";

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
