import { LoginForm } from "./LoginForm";

export const metadata = { title: "Entrar no CMS", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dark-canvas px-5">
      <div className="w-full max-w-sm rounded bg-surface p-8 shadow-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mv-logo-wireframe-navy.svg" alt="Marcio Vitale" width={90} height={80} className="h-20 w-auto" />
        <p className="mb-6 text-sm text-muted">Área administrativa</p>
        <LoginForm />
      </div>
    </main>
  );
}
