import Link from "next/link";
import { formatDate } from "@/lib/site";
import type { PublicEvent } from "@/modules/events/service";

const KIND: Record<string, string> = { exposicao: "Exposição", vernissage: "Vernissage", show: "Show", lancamento: "Lançamento", palestra: "Palestra", workshop: "Workshop", encontro: "Encontro" };

export function EventCard({ ev }: { ev: PublicEvent }) {
  return (
    <article className="grid gap-4 border-t border-line pt-5 md:grid-cols-[10rem_1fr]">
      <p className="font-display text-lg text-navy">
        <time dateTime={new Date(ev.startAt).toISOString()}>{formatDate(ev.startAt, { day: "2-digit", month: "short", year: "numeric", timeZone: ev.timezone })}</time>
      </p>
      <div>
        <p className="text-xs uppercase tracking-widest text-muted">{KIND[ev.kind] ?? ev.kind} · {ev.modality}{ev.status === "cancelled" ? " · Cancelado" : ""}</p>
        <h3 className="mt-1 text-2xl"><Link href={`/eventos/${ev.slug}`} className="text-navy hover:underline">{ev.title}</Link></h3>
        {ev.summary && <p className="mt-1 text-ink/75">{ev.summary}</p>}
        {ev.venueName && <p className="mt-1 text-sm text-muted">{ev.venueName}</p>}
      </div>
    </article>
  );
}
