"use client";
import { useActionState } from "react";
import type { ActionState } from "@/lib/cms/actions";

/** Formulário de server action com estado de erro/sucesso acessível. */
export function ActionForm({ action, children, className = "space-y-4", confirm }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; children: React.ReactNode; className?: string; confirm?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-green-800">{state.message}</p>}
    </form>
  );
}
