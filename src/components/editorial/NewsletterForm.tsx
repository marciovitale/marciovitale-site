"use client";
import Link from "next/link";
import { useState } from "react";

const TOPICS = [
  ["arte", "Arte"],
  ["musica", "Música"],
  ["escrita", "Escrita"],
  ["poesia", "Poesia"],
  ["lideranca", "Liderança"],
  ["eventos", "Eventos"],
] as const;

export function NewsletterForm({ tone = "light", showTopics = false }: { tone?: "light" | "dark"; showTopics?: boolean }) {
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");
  const dark = tone === "dark";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("sending");
    const res = await fetch("/api/v1/newsletter/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: fd.get("email"), consent: fd.get("consent") === "on", topics: fd.getAll("topics"), website: fd.get("website") }),
    }).catch(() => null);
    if (res?.ok) {
      setState("ok");
      setMessage("Quase lá: enviamos um e-mail para você confirmar a inscrição.");
    } else {
      const body = await res?.json().catch(() => null);
      setState("error");
      setMessage(body?.error?.message ?? "Não foi possível concluir agora. Tente novamente.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3" aria-describedby="newsletter-status">
      <label htmlFor={`nl-email-${tone}`} className={`block text-sm font-medium ${dark ? "text-dark-ink" : "text-ink"}`}>Receba novidades por e-mail</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input id={`nl-email-${tone}`} name="email" type="email" required autoComplete="email" placeholder="seu@email.com"
          className={`min-w-0 flex-1 rounded border px-3 py-2 ${dark ? "border-white/30 bg-white/10 text-dark-ink placeholder:text-dark-ink/50" : "border-line bg-surface"}`} />
        <button type="submit" disabled={state === "sending"}
          className={`rounded px-5 py-2 font-medium ${dark ? "bg-dark-ink text-navy" : "bg-navy text-white"} disabled:opacity-60`}>
          {state === "sending" ? "Enviando…" : "Assinar"}
        </button>
      </div>
      {showTopics && (
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <legend className="mb-1 text-sm">Temas de interesse (opcional)</legend>
          {TOPICS.map(([v, l]) => (
            <label key={v} className="flex items-center gap-1.5"><input type="checkbox" name="topics" value={v} /> {l}</label>
          ))}
        </fieldset>
      )}
      <div aria-hidden className="hidden"><label>Não preencha<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className={`flex items-start gap-2 text-sm ${dark ? "text-dark-ink/80" : "text-muted"}`}>
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>Aceito receber a newsletter de Marcio Vitale. Posso cancelar a qualquer momento. Veja a <Link href="/privacidade" className="underline">política de privacidade</Link>.</span>
      </label>
      <p id="newsletter-status" role="status" aria-live="polite" className={`text-sm ${state === "error" ? (dark ? "text-accent" : "text-red-700") : ""}`}>{message}</p>
    </form>
  );
}
