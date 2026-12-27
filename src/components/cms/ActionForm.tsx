"use client";
import { startTransition, useActionState } from "react";
import type { ActionState } from "@/lib/cms/actions";

/**
 * Formulário de server action com estado de erro/sucesso acessível. `keepValues` mantém o que foi digitado
 * depois do envio (o React limpa o formulário por padrão): um texto colado não se perde quando há erro.
 */
export function ActionForm({ action, children, className = "space-y-4", confirm, keepValues = false }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; children: React.ReactNode; className?: string; confirm?: string; keepValues?: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) return e.preventDefault();
        if (!keepValues) return;
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-green-800">{state.message}</p>}
    </form>
  );
}
