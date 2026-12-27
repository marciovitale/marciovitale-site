import Link from "next/link";
import { listMural } from "@/modules/mural/queries";

/** Convite para o mural nas seções de música e de poesia. Sem textos no ar, não aparece. */
export async function MuralTeaser() {
  const items = await listMural();
  if (!items.length) return null;
  return (
    <section aria-labelledby="mural-convite" className="drift mb-14 mt-8 rounded-2xl border border-line bg-surface px-6 py-8 md:px-10">
      <h2 id="mural-convite" className="text-2xl md:text-3xl">Mural de letras, canções e poesias</h2>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-display text-lg">
        {items.slice(0, 4).map((i) => <li key={i.id}><Link href={`/mural/${i.slug}`} className="underline underline-offset-4">{i.title}</Link></li>)}
      </ul>
      <p className="mt-6"><Link href="/mural" className="inline-block rounded bg-navy px-5 py-2.5 font-medium">Ver o mural</Link></p>
    </section>
  );
}

/** Letras do mural ligadas a um álbum, na página do álbum. */
export async function AlbumLyrics({ album }: { album: string }) {
  const items = (await listMural()).filter((i) => i.album?.slug === album);
  if (!items.length) return null;
  return (
    <section aria-labelledby="letras-do-album" className="mt-10">
      <h2 id="letras-do-album" className="text-2xl text-navy">Letras deste álbum</h2>
      <ul className="mt-3 space-y-2 text-lg">
        {items.map((i) => <li key={i.id}><Link href={`/mural/${i.slug}`} className="text-navy underline underline-offset-4">{i.title}</Link></li>)}
      </ul>
    </section>
  );
}
