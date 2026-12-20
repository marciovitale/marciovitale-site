import { Suspense } from "react";

async function Field({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <input type="hidden" name="token" value={(token ?? "").slice(0, 100)} />;
}

/** Formulário de ação explícita (POST) com token vindo do link do e-mail. */
export function TokenPostForm({ action, label, searchParams }: { action: string; label: string; searchParams: Promise<{ token?: string }> }) {
  return (
    <form method="post" action={action} className="max-w-md">
      <Suspense fallback={null}><Field searchParams={searchParams} /></Suspense>
      <button type="submit" className="rounded bg-navy px-6 py-3 text-white">{label}</button>
    </form>
  );
}
