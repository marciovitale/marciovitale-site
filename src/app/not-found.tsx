import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-32 text-center">
      <p className="text-sm uppercase tracking-widest text-muted">404</p>
      <h1 className="mt-3 text-4xl text-navy">Página não encontrada</h1>
      <p className="mt-4 text-ink/75">O conteúdo pode ter mudado de endereço ou ainda não foi publicado.</p>
      <Link href="/" className="mt-8 inline-block rounded bg-navy px-5 py-2.5 text-white">Voltar ao início</Link>
    </main>
  );
}
