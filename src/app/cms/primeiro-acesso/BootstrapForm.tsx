"use client";
import { useActionState } from "react";
import { bootstrapOwner } from "./actions";

const input = "mt-1 block w-full rounded border border-line px-3 py-2";

export function BootstrapForm() {
  const [state, action, pending] = useActionState(bootstrapOwner, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium">Código de configuração<input name="token" required autoComplete="off" spellCheck={false} className={`${input} font-mono text-xs`} /></label>
      <label className="block text-sm font-medium">Seu nome<input name="name" required autoComplete="name" defaultValue="Marcio Vitale" className={input} /></label>
      <label className="block text-sm font-medium">E-mail<input name="email" type="email" required autoComplete="username" className={input} /></label>
      <label className="block text-sm font-medium">Senha (mín. 14 caracteres)<input name="password" type="password" required minLength={14} autoComplete="new-password" className={input} /></label>
      <label className="block text-sm font-medium">Repita a senha<input name="confirm" type="password" required minLength={14} autoComplete="new-password" className={input} /></label>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded bg-navy py-2.5 text-white disabled:opacity-60">{pending ? "Criando…" : "Criar conta e configurar MFA"}</button>
    </form>
  );
}
