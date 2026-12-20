"use client";
import Link from "next/link";
import { useState } from "react";

const KINDS = [
  ["geral", "Assunto geral"],
  ["galeria", "Galeria / aquisição de obra"],
  ["imprensa", "Imprensa"],
  ["palestra", "Palestra ou mentoria"],
  ["musica", "Música"],
  ["projeto", "Projeto"],
] as const;

export function ContactForm({ defaultSubject, defaultKind }: { defaultSubject?: string; defaultKind?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("busy");
    const res = await fetch("/api/v1/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(fd)) }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok) {
      setState("done");
      setMsg("Mensagem enviada. Obrigado pelo contato!");
    } else {
      setState("error");
      setMsg(body?.error?.message ?? "Não foi possível enviar agora.");
    }
  }
  if (state === "done") return <p role="status" className="max-w-xl rounded border border-navy bg-surface p-5 text-navy">{msg}</p>;
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">Nome<input name="name" required maxLength={120} autoComplete="name" className="mt-1 block w-full rounded border border-line px-3 py-2 font-normal" /></label>
        <label className="text-sm font-medium">E-mail<input name="email" type="email" required autoComplete="email" className="mt-1 block w-full rounded border border-line px-3 py-2 font-normal" /></label>
      </div>
      <label className="text-sm font-medium">Tipo
        <select name="kind" defaultValue={defaultKind ?? "geral"} className="mt-1 block w-full rounded border border-line px-3 py-2 font-normal">
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Assunto<input name="subject" required maxLength={200} defaultValue={defaultSubject} className="mt-1 block w-full rounded border border-line px-3 py-2 font-normal" /></label>
      <label className="text-sm font-medium">Mensagem<textarea name="message" required maxLength={5000} rows={6} className="mt-1 block w-full rounded border border-line px-3 py-2 font-normal" /></label>
      <div aria-hidden className="hidden"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <p className="text-xs text-muted">Usamos seus dados apenas para responder a esta mensagem. Veja a <Link href="/privacidade" className="underline">política de privacidade</Link>.</p>
      <div><button type="submit" disabled={state === "busy"} className="rounded bg-navy px-6 py-3 text-white disabled:opacity-60">{state === "busy" ? "Enviando…" : "Enviar"}</button></div>
      <p role="status" aria-live="polite" className="text-sm text-red-700">{msg}</p>
    </form>
  );
}
