import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/States";
import { buildCollectionFloor, buildFloor, FLOORS } from "@/modules/visita/floors";
import { GallerySceneLoader } from "./GallerySceneLoader";

/** Um pavimento da galeria virtual: caminhada 3D + a mesma informação em HTML simples logo abaixo. */
export async function VisitaFloor({ slug, collection }: { slug: string; collection?: { slug: string; room: number } }) {
  const floor = collection ? await buildCollectionFloor(collection.slug, collection.room) : await buildFloor(slug);
  if (!floor) notFound();
  const refs = FLOORS.map(({ slug, name, title }) => ({ slug, name, title }));
  const links = floor.items.filter((i) => (i.kind === "link" || i.kind === "art") && i.href);
  return (
    <>
      <h1 className="sr-only">Galeria virtual · {floor.name}: {floor.title}</h1>
      <GallerySceneLoader floor={floor} floors={refs} preview={process.env.VERCEL_ENV !== "production"} />
      <section id="depois-da-visita" aria-labelledby="dv-t" className="scroll-mt-20 border-t border-line py-14">
        <Container className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 id="dv-t" className="text-3xl text-navy">{floor.name} · {floor.title}</h2>
            <p className="mt-2 text-muted">{floor.sub}</p>
            {links.length > 0 && (
              <ul className="mt-6 space-y-2">
                {links.map((i, n) => (
                  <li key={n}><Link className="text-navy underline underline-offset-4" href={(i as { href: string }).href}>{(i as { title: string }).title}</Link></li>
                ))}
              </ul>
            )}
          </div>
          <nav aria-label="Pavimentos da galeria">
            <h2 className="text-xl text-navy">Outros pavimentos</h2>
            <ul className="mt-4 space-y-2">
              {refs.map((f) => (
                <li key={f.slug}>
                  <Link className="text-navy underline underline-offset-4" href={f.slug === "terreo" ? "/visita" : `/visita/${f.slug}`} aria-current={f.slug === (floor.parent ?? floor.slug) ? "page" : undefined}>
                    {f.name} · {f.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      </section>
    </>
  );
}
