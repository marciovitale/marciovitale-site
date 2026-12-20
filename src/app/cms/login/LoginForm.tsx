"use client";
import { useActionState } from "react";
import { login } from "../auth-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm font-medium">E-mail<input name="email" type="email" required autoComplete="username" className="mt-1 block w-full rounded border border-line px-3 py-2" /></label>
      <label className="block text-sm font-medium">Senha<input name="password" type="password" required autoComplete="current-password" className="mt-1 block w-full rounded border border-line px-3 py-2" /></label>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded bg-navy py-2.5 text-white disabled:opacity-60">{pending ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
