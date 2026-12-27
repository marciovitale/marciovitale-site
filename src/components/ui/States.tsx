import Link from "next/link";

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded border border-dashed border-line bg-surface px-6 py-12 text-center">
      <p className="font-display text-xl text-navy">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-prose text-muted">{children}</div>}
      {action && (
        <Link href={action.href} className="mt-5 inline-block rounded bg-navy px-4 py-2 text-white">{action.label}</Link>
      )}
    </div>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-4 rounded bg-line" style={{ width: `${90 - i * 12}%` }} />
      ))}
    </div>
  );
}

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <div role="status" className="py-8">
      <span className="sr-only">{label}</span>
      <Skeleton />
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="mb-6 text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li><Link href="/" className="hover:underline">Início</Link></li>
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span aria-hidden>/</span>
            {it.href ? <Link href={it.href} className="hover:underline">{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro?: React.ReactNode }) {
  return (
    <header className="depth mb-12 max-w-3xl" data-depth="-7">
      {eyebrow && <p className="mb-3 text-sm uppercase tracking-[0.2em] text-muted">{eyebrow}</p>}
      <h1 className="text-4xl text-navy md:text-6xl">{title}</h1>
      {intro && <div className="mt-5 text-lg text-ink/80 md:text-xl">{intro}</div>}
    </header>
  );
}

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-site px-5 md:px-10 ${className}`}>{children}</div>;
}
