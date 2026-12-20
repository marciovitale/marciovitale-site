import { LoginForm } from "./LoginForm";

export const metadata = { title: "Entrar no CMS", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dark-canvas px-5">
      <div className="w-full max-w-sm rounded bg-surface p-8 shadow-xl">
        <p className="font-display text-2xl text-navy">Marcio Vitale</p>
        <p className="mb-6 text-sm text-muted">Área administrativa</p>
        <LoginForm />
      </div>
    </main>
  );
}
