import "server-only";
import { config } from "@/lib/config";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  attachments?: { filename: string; content: string; contentType: string }[];
};

/**
 * Adapter de e-mail transacional. Sem provedor configurado, registra no log
 * (apenas fora de produção) e NÃO reporta como entregue.
 */
export async function sendEmail(msg: EmailMessage): Promise<{ delivered: boolean; provider: string; id?: string }> {
  const cfg = config();
  if (!cfg.emailConfigured) {
    if (cfg.isProduction) throw new Error("Provedor de e-mail não configurado");
    console.info(JSON.stringify({ level: "info", msg: "email.log_adapter", to: maskEmail(msg.to), subject: msg.subject }));
    return { delivered: false, provider: "log" };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.EMAIL_PROVIDER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: cfg.EMAIL_FROM,
      reply_to: cfg.EMAIL_REPLY_TO,
      to: [msg.to],
      subject: msg.subject,
      text: msg.text,
      attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`email provider status ${res.status}`);
  const body = (await res.json()) as { id?: string };
  return { delivered: true, provider: "resend", id: body.id };
}

export function maskEmail(email: string): string {
  const [u, d] = email.split("@");
  return `${(u ?? "").slice(0, 2)}***@${d ?? ""}`;
}
