"use client";
import { useState } from "react";

export function RsvpForm({ slug, guestLimit, inviteToken }: { slug: string; guestLimit: number; inviteToken?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setState("busy");
    const res = await fetch(`/api/v1/events/${encodeURIComponent(slug)}/rsvp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        email: fd.get("email"),
        partySize: Number(fd.get("partySize") ?? 1),
        accessibilityNotes: fd.get("accessibilityNotes") || null,
        newsletterOptIn: fd.get("newsletter") === "on",
        inviteToken: inviteToken ?? null,
        website: fd.get("website"),
      }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok) {
      setState("done");
      setMsg(body.status === "confirmed" ? "Presença confirmada! Enviamos os detalhes e o arquivo de calendário por e-mail." : "O evento está lotado: você entrou na lista de espera e avisaremos se abrir vaga.");
    } else {
      setState("error");
      setMsg(body?.error?.message ?? "Não foi possível confirmar agora.");
    }
  }

  if (state === "done") return <p role="status" className="rounded border border-navy bg-surface p-5 text-navy">{msg}</p>;

  return (
    <form onSubmit={submit} className="space-y-4 rounded border border-line bg-surface p-6">
      <h2 className="text-2xl text-navy">Confirmar presença</h2>
      <div>
        <label htmlFor="rsvp-name" className="block text-sm font-medium">Nome</label>
        <input id="rsvp-name" name="name" required maxLength={120} autoComplete="name" className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      <div>
        <label htmlFor="rsvp-email" className="block text-sm font-medium">E-mail</label>
        <input id="rsvp-email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      <div>
        <label htmlFor="rsvp-party" className="block text-sm font-medium">Pessoas (incluindo você)</label>
        <select id="rsvp-party" name="partySize" className="mt-1 rounded border border-line px-3 py-2">
          {Array.from({ length: guestLimit + 1 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="rsvp-a11y" className="block text-sm font-medium">Necessidades de acessibilidade (opcional)</label>
        <textarea id="rsvp-a11y" name="accessibilityNotes" maxLength={500} rows={2} className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      <div aria-hidden className="hidden"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <label className="flex items-start gap-2 text-sm text-muted">
        <input type="checkbox" name="newsletter" className="mt-1" />
        <span>Quero receber a newsletter (opcional, separado da confirmação).</span>
      </label>
      <button type="submit" disabled={state === "busy"} className="rounded bg-navy px-6 py-3 font-medium text-white disabled:opacity-60">{state === "busy" ? "Enviando…" : "Confirmar"}</button>
      <p role="status" aria-live="polite" className="text-sm text-red-700">{msg}</p>
    </form>
  );
}
