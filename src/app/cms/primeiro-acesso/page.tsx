import { Suspense } from "react";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { BootstrapForm } from "./BootstrapForm";

export const metadata = { title: "Primeiro acesso ao CMS", robots: { index: false, follow: false } };

async function Gate() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users);
  const enabled = n === 0 && (process.env.SETUP_TOKEN ?? "").length >= 32;
  if (!enabled) {
    return (
      <p className="text-sm">
        O primeiro acesso já foi feito ou está desativado. <Link href="/cms/login" className="underline">Ir para o login</Link>.
      </p>
    );
  }
  return <BootstrapForm />;
}

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dark-canvas px-5 py-10">
      <div className="w-full max-w-sm rounded bg-surface p-8 shadow-xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mv-logo-wireframe-navy.svg" alt="Marcio Vitale" width={90} height={80} className="h-20 w-auto" />
        <p className="mb-6 text-sm text-muted">Criar a conta de administrador</p>
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <Gate />
        </Suspense>
      </div>
    </main>
  );
}
