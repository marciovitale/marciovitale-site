import Link from "next/link";
import { formatDate } from "@/lib/site";
import { listEditions } from "@/modules/revista/queries";
import { MAGAZINE, type Edition } from "@/modules/revista/types";
import { PHONE } from "./paginate";
import { CoverSheet } from "./sheets";
import "./revista.css";

export const issueDate = (e: Edition) => (e.date ? formatDate(e.date, { month: "long", year: "numeric" }) : "");

/** Capa em miniatura: a mesma página 1 do flipbook, na largura do cartão. */
function CoverThumb({ edition }: { edition: Edition }) {
  return (
    <div aria-hidden className="relative aspect-[4/5] w-full overflow-hidden shadow-[0_18px_40px_-18px_rgb(0_0_0/0.55)] [container-type:inline-size]">
      <CoverSheet edition={edition} dateLabel={issueDate(edition)} sheet={PHONE} fluid />
    </div>
  );
}

export function MagazineCard({ edition: e }: { edition: Edition }) {
  return (
    <Link href={`/revista/${e.slug}`} className="group block">
      <CoverThumb edition={e} />
      <h3 className="mt-5 text-2xl text-navy group-hover:underline">{e.title}</h3>
      {issueDate(e) && <p className="text-sm text-muted">{issueDate(e)}</p>}
    </Link>
  );
}

/** Convite para a revista em Autor & Escritor, com a edição mais recente. */
export async function MagazineTeaser() {
  const latest = (await listEditions()).find((e) => e.kind === "edicao");
  if (!latest) return null;
  return (
    <section aria-labelledby="revista-t" className="mb-16 grid items-center gap-8 border-y border-line py-10 md:grid-cols-[260px_1fr] md:gap-12">
      <Link href={`/revista/${latest.slug}`} className="block max-w-[260px]" aria-label={`Abrir a edição ${latest.title}`}><CoverThumb edition={latest} /></Link>
      <div>
        <h2 id="revista-t" className="text-3xl text-navy md:text-4xl">Revista {MAGAZINE}</h2>
        <p className="mt-3 max-w-prose text-lg text-ink/80">A newsletter de Marcio Vitale em formato de revista, para folhear. Na edição mais recente: <em>{latest.title}</em></p>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
          <Link href={`/revista/${latest.slug}`} className="rounded bg-navy px-5 py-2.5 text-white">Folhear a edição</Link>
          <Link href="/revista" className="py-2.5 text-navy underline underline-offset-4">Todas as edições</Link>
        </p>
      </div>
    </section>
  );
}
