"use client";
import { useActionState } from "react";
import { enrollMfa, verifyMfa } from "../auth-actions";

export function CodeForm({ secret }: { secret?: string }) {
  const [state, action, pending] = useActionState(secret ? enrollMfa : verifyMfa, null);
  return (
    <form action={action} className="space-y-4">
      {secret && <input type="hidden" name="secret" value={secret} />}
      <label className="block text-sm font-medium">Código
        <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoComplete="one-time-code" autoFocus className="mt-1 block w-full rounded border border-line px-3 py-2 text-center text-2xl tracking-[0.4em]" />
      </label>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="w-full rounded bg-navy py-2.5 text-white disabled:opacity-60">{pending ? "Verificando…" : secret ? "Ativar e entrar" : "Verificar"}</button>
    </form>
  );
}
