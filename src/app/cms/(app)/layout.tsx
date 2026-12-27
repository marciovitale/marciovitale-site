import Link from "next/link";
import { Suspense } from "react";
import { pageUser } from "@/lib/cms/page-guard";
import { can } from "@/lib/auth/rbac";
import { logout } from "../auth-actions";

export const metadata = { title: { default: "CMS", template: "%s — CMS Marcio Vitale" }, robots: { index: false, follow: false } };

const NAV = [
  ["/cms", "Painel", "cms:read"],
  ["/cms/conteudo", "Conteúdo", "content:write"],
  ["/cms/mural", "Mural", "content:write"],
  ["/cms/acervo", "Acervo", "art:write"],
  ["/cms/colecoes", "Coleções", "art:write"],
  ["/cms/flipbooks", "Flipbooks", "art:write"],
  ["/cms/midia", "Mídia", "art:write"],
  ["/cms/loja", "Loja e pedidos", "commerce:orders"],
  ["/cms/eventos", "Eventos", "events:write"],
  ["/cms/audiencia", "Audiência", "audience:read"],
  ["/cms/social", "Social Hub", "social:write"],
  ["/cms/configuracoes", "Configurações", "admin:users"],
  ["/cms/auditoria", "Auditoria", "admin:audit"],
] as const;

async function Shell({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="dark-surface bg-dark-canvas text-dark-ink md:w-60 md:shrink-0">
        <div className="p-5">
          <Link href="/cms" aria-label="Painel do CMS">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mv-logo-wireframe-white.svg" alt="Marcio Vitale" width={68} height={60} className="h-14 w-auto" />
          </Link>
          <p className="text-xs text-dark-ink/60">CMS · {user.roles.join(", ")}</p>
        </div>
        <nav aria-label="CMS">
          <ul className="flex flex-wrap gap-1 px-3 pb-4 md:flex-col">
            {NAV.filter(([, , p]) => can(user.roles, p)).map(([href, label]) => (
              <li key={href}><Link href={href} className="block rounded px-3 py-1.5 text-sm hover:bg-white/10">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-white/10 p-4 text-xs text-dark-ink/70">
          <p className="truncate">{user.email}</p>
          <div className="mt-2 flex gap-3">
            <Link href="/" target="_blank" className="underline">Ver site</Link>
            <form action={logout}><button type="submit" className="underline">Sair</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 bg-canvas p-5 md:p-10">{children}</div>
    </div>
  );
}

export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-10">Carregando…</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
