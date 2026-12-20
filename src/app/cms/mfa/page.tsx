import { CodeForm } from "./CodeForm";

export const metadata = { title: "Verificação em duas etapas", robots: { index: false } };

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dark-canvas px-5">
      <div className="w-full max-w-sm rounded bg-surface p-8 shadow-xl">
        <h1 className="mb-2 text-2xl text-navy">Verificação em duas etapas</h1>
        <p className="mb-6 text-sm text-muted">Digite o código de 6 dígitos do seu aplicativo autenticador.</p>
        <CodeForm />
      </div>
    </main>
  );
}
