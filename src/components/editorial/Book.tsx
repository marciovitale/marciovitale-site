import Link from "next/link";
import type { PublicContent } from "@/modules/content/queries";
import { bookCover, bookQuotes } from "@/modules/content/books";
import { publicPathFor } from "@/modules/content/paths";

export function BookCover({ src, title, className = "" }: { src: string; title: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`Capa do livro ${title}, de Marcio Vitale`} width={642} height={1000} className={`h-auto w-full shadow-xl ${className}`} />
  );
}

/** Livro em destaque no topo da seção: capa, apresentação e algumas citações. */
export function BookFeature({ book }: { book: PublicContent }) {
  const cover = bookCover(book.meta);
  const quotes = bookQuotes(book.bodyMd).slice(0, 3);
  const href = publicPathFor(book);
  const id = `livro-${book.slug}`;
  return (
    <section aria-labelledby={id} className="mb-16 grid gap-10 border-t border-ink/80 pt-10 md:grid-cols-[minmax(0,18rem)_1fr] md:gap-14">
      {cover && (
        <Link href={href} className="mx-auto block w-full max-w-60 self-start md:max-w-none">
          <BookCover src={cover} title={book.title} />
        </Link>
      )}
      <div className={cover ? "" : "md:col-span-2"}>
        <p className="text-xs uppercase tracking-widest text-muted">Livro</p>
        <h2 id={id} className="mt-3 text-4xl text-navy md:text-5xl"><Link href={href} className="hover:underline">{book.title}</Link></h2>
        {book.summary && <p className="mt-4 max-w-2xl text-xl text-ink/75">{book.summary}</p>}
        {quotes.length > 0 && (
          <ul className="mt-8 max-w-2xl space-y-6" aria-label={`Citações de ${book.title}`}>
            {quotes.map((q) => (
              <li key={q.text}>
                <figure className="border-l-[3px] border-accent pl-5">
                  <blockquote className="font-display text-xl text-ink md:text-2xl">{q.text}</blockquote>
                  {q.source && <figcaption className="mt-1 text-sm text-muted">{q.source}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-8"><Link href={href} className="rounded bg-navy px-5 py-3 font-medium text-white">Conhecer o livro</Link></p>
      </div>
    </section>
  );
}
