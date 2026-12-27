import Link from "next/link";
import { Suspense } from "react";
import { MuralLine } from "@/components/mural/MuralWall";
import { Container, Loading } from "@/components/ui/States";
import { MURAL_KINDS } from "@/modules/mural/kinds";
import { listMural } from "@/modules/mural/queries";

const description = "Letras, canções e poesias de Marcio Vitale, penduradas uma a uma.";
export const metadata = { title: "Mural de letras, canções e poesias", description, alternates: { canonical: "/mural" } };

async function Wall({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const [{ tipo }, all] = await Promise.all([searchParams, listMural()]);
  const kind = MURAL_KINDS.find((k) => k.slug === tipo);
  const items = kind ? all.filter((i) => i.type === kind.type) : all;
  const present = MURAL_KINDS.filter((k) => all.some((i) => i.type === k.type));
  const filters = [{ href: "/mural", label: "Tudo", on: !kind }, ...present.map((k) => ({ href: `/mural?tipo=${k.slug}`, label: k.plural, on: kind?.type === k.type }))];
  return (
    <>
      {present.length > 1 && (
        <nav aria-label="Filtrar o mural" className="mb-12 flex flex-wrap gap-2">
          {filters.map((f) => (
            <Link key={f.href} href={f.href} scroll={false} aria-current={f.on ? "page" : undefined} className={`rounded px-4 py-2 ${f.on ? "bg-canvas font-medium text-navy" : "border border-white/40 hover:border-white"}`}>{f.label}</Link>
          ))}
        </nav>
      )}
      {items.length > 0 ? (
        <MuralLine items={items} label={kind?.plural ?? "Letras, canções e poesias"} />
      ) : (
        <p className="border-t-2 border-[#8583a3] pt-8 font-display text-2xl">
          {kind ? <>Ainda não há {kind.plural.toLowerCase()} no mural. <Link href="/mural" className="underline underline-offset-4">Ver tudo</Link></> : <>O varal está montado. Os primeiros textos chegam em breve. <Link href="/musica-composicao" className="underline underline-offset-4">Enquanto isso, ouça os álbuns</Link></>}
        </p>
      )}
    </>
  );
}

export default function Page(props: { searchParams: Promise<{ tipo?: string }> }) {
  return (
    <div className="mural-wall dark-surface -mb-24">
      <Container className="pb-28 pt-14 md:pt-20">
        <h1 className="text-6xl md:text-8xl">Mural</h1>
        <p className="mb-10 mt-4 max-w-xl text-lg text-dark-ink/85 md:text-xl">{description}</p>
        <Suspense fallback={<Loading />}><Wall {...props} /></Suspense>
      </Container>
    </div>
  );
}
