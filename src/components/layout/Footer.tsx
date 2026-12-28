import Link from "next/link";
import { VERTICALS } from "@/modules/content/verticals";
import { Suspense } from "react";
import { NewsletterForm } from "@/components/editorial/NewsletterForm";
import { MotionToggle } from "@/components/ambient/MotionToggle";
import { listPublishedPages, pagePlacement } from "@/modules/content/queries";

/** Páginas que o CMS marcou com "Mostrar no rodapé". */
async function FooterPages() {
  const pages = (await listPublishedPages()).filter((p) => pagePlacement(p.meta).showInFooter);
  return pages.map((p) => (
    <li key={p.id}><Link href={`/${p.slug}`} className="hover:underline">{p.title}</Link></li>
  ));
}

export function Footer() {
  return (
    <footer className="site-footer mt-24 text-dark-ink">
      <div className="mx-auto grid max-w-site gap-12 px-5 py-16 md:grid-cols-12 md:px-10">
        <div className="md:col-span-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mv-logo-wireframe-white.svg" alt="Marcio Vitale" width={125} height={110} className="h-28 w-auto" />
          <p className="mt-3 max-w-md text-dark-ink/80">Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.</p>
          <div className="mt-8">
            <NewsletterForm tone="dark" />
          </div>
        </div>
        <nav aria-label="Rodapé — universo" className="md:col-span-3">
          <h2 className="mb-3 text-sm uppercase tracking-widest text-dark-ink/60">Universo</h2>
          <ul className="space-y-2">
            {VERTICALS.map((v) => (
              <li key={v.key}><Link href={v.path} className="hover:underline">{v.title}</Link></li>
            ))}
            <li><Link href="/mural" className="hover:underline">Mural</Link></li>
            <li><Link href="/revista" className="hover:underline">Revista [IA]GORA?</Link></li>
            <li><Link href="/galeria" className="hover:underline">Galeria</Link></li>
            <li><Link href="/visita" className="hover:underline">Galeria virtual</Link></li>
          </ul>
        </nav>
        <nav aria-label="Rodapé — informações" className="md:col-span-4">
          <h2 className="mb-3 text-sm uppercase tracking-widest text-dark-ink/60">Informações</h2>
          <ul className="space-y-2">
            <li><Link href="/sobre" className="hover:underline">Sobre</Link></li>
            <Suspense fallback={null}><FooterPages /></Suspense>
            {[
              ["/eventos", "Agenda"],
              ["/imprensa", "Imprensa"],
              ["/contato", "Contato"],
              ["/politica-de-vendas", "Política de vendas"],
              ["/privacidade", "Privacidade"],
              ["/termos", "Termos de uso"],
              ["/acessibilidade", "Acessibilidade"],
            ].map(([href, label]) => (
              <li key={href}><Link href={href} className="hover:underline">{label}</Link></li>
            ))}
            <li><MotionToggle /></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-site px-5 py-6 text-sm text-dark-ink/60 md:px-10">© Marcio Vitale. Obras, textos e músicas protegidos por direitos autorais. ByVitale é assinatura artística de Marcio Vitale.</p>
      </div>
    </footer>
  );
}
