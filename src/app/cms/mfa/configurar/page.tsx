import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { currentSession } from "@/lib/auth/session";
import { newTotpSecret, totpUri } from "@/lib/crypto";
import { CodeForm } from "../CodeForm";

export const metadata = { title: "Configurar autenticação", robots: { index: false } };

async function Enroll() {
  await connection(); // sempre por requisição: segredo TOTP novo a cada visita
  const s = await currentSession();
  if (!s) redirect("/cms/login");
  if (s.totpEnabled) redirect("/cms/mfa");
  const secret = newTotpSecret();
  const qr = await QRCode.toDataURL(totpUri(secret, s.email), { margin: 1, width: 220 });
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qr} alt="QR code para o aplicativo autenticador" width={220} height={220} className="mx-auto" />
      <p className="my-4 break-all rounded bg-canvas p-2 text-center font-mono text-xs">{secret}</p>
      <CodeForm secret={secret} />
    </>
  );
}

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-dark-canvas px-5">
      <div className="w-full max-w-sm rounded bg-surface p-8 shadow-xl">
        <h1 className="mb-2 text-2xl text-navy">Ative a verificação em duas etapas</h1>
        <p className="mb-6 text-sm text-muted">Obrigatória para acessar o CMS. Escaneie o QR code com um app autenticador (1Password, Google Authenticator, Authy) e digite o código.</p>
        <Suspense fallback={<p>Carregando…</p>}><Enroll /></Suspense>
      </div>
    </main>
  );
}
