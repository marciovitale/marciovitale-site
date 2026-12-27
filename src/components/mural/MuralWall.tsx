import Link from "next/link";
import { CONTENT_TYPE_LABEL } from "@/modules/content/verticals";
import type { MuralItem } from "@/modules/mural/queries";
import { excerpt } from "@/modules/mural/text";
import "./mural.css";

export function MuralCard({ item }: { item: MuralItem }) {
  const { stanzas, truncated } = excerpt(item.bodyMd);
  const facts = [CONTENT_TYPE_LABEL[item.type], item.album && `do álbum ${item.album.title}`, item.writtenAt].filter(Boolean).join(", ");
  return (
    <article className="mural-sheet mural-card" data-kind={item.type}>
      <div className="mural-staff" aria-hidden />
      <h2><Link href={`/mural/${item.slug}`}>{item.title}</Link></h2>
      <div className="mural-lines">
        {stanzas.map((s, i) => <p key={i}>{s.map((l, j) => <span key={j}>{l}</span>)}</p>)}
      </div>
      <p className="mural-foot">{facts}{truncated && <span className="mt-1 block font-medium text-navy underline">Ler inteira</span>}</p>
    </article>
  );
}

export function MuralLine({ items, label }: { items: MuralItem[]; label: string }) {
  return (
    <ul className="mural-line" aria-label={label}>
      {items.map((i) => <li key={i.id} className="mural-hang"><MuralCard item={i} /></li>)}
    </ul>
  );
}
