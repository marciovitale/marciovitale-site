import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { config } from "@/lib/config";
import { sendEmail } from "@/lib/email";
import { formatMoney } from "@/lib/money";
import { buildIcs } from "@/modules/events/ics";
import type { Handler } from "./outbox";
import type { PaymentGateway } from "@/modules/commerce/gateway";
import { markOrderPaid } from "@/modules/commerce/service";

function dt(d: Date, tz: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeStyle: "short", timeZone: tz }).format(d);
}

/** Exige entrega real em produção; em dev o adapter de log não marca como entregue mas conclui o job. */
async function deliver(msg: Parameters<typeof sendEmail>[0]) {
  const r = await sendEmail(msg);
  if (!r.delivered && config().isProduction) throw new Error("e-mail não entregue");
}

export function buildHandlers(gateway: PaymentGateway | null): Record<string, Handler> {
  const appUrl = config().APP_URL;
  return {
    "email.newsletter_confirm": async (row) => {
      const { email, confirmToken } = row.payload as { email: string; confirmToken: string };
      await deliver({
        to: email,
        subject: "Confirme sua inscrição — Marcio Vitale",
        text: `Olá!\n\nPara confirmar sua inscrição na newsletter, acesse:\n${appUrl}/newsletter/confirmar?token=${encodeURIComponent(confirmToken)}\n\nSe não foi você, ignore esta mensagem.`,
      });
    },
    "email.newsletter_welcome": async (row) => {
      const { email, unsubscribeToken } = row.payload as { email: string; unsubscribeToken: string };
      await deliver({
        to: email,
        subject: "Inscrição confirmada — Marcio Vitale",
        text: `Inscrição confirmada. Obrigado!\n\nPara cancelar a qualquer momento:\n${appUrl}/newsletter/cancelar?token=${encodeURIComponent(unsubscribeToken)}`,
      });
    },
    "email.rsvp": async (row) => {
      const { rsvpId, cancelToken } = row.payload as { rsvpId: string; cancelToken: string };
      const [r] = await db
        .select({ rsvp: schema.eventRsvps, event: schema.events })
        .from(schema.eventRsvps)
        .innerJoin(schema.events, eq(schema.events.id, schema.eventRsvps.eventId))
        .where(eq(schema.eventRsvps.id, rsvpId));
      if (!r) return;
      const { rsvp, event } = r;
      const where = [event.venueName, event.addressPublic].filter(Boolean).join(" — ") || (event.modality === "online" ? "Online (link enviado pelo organizador)" : "");
      const statusLine = rsvp.status === "confirmed" ? "Sua presença está confirmada." : "Você está na lista de espera. Avisaremos se uma vaga abrir.";
      await deliver({
        to: rsvp.emailNormalized,
        subject: `${rsvp.status === "confirmed" ? "Presença confirmada" : "Lista de espera"}: ${event.title}`,
        text: `Olá, ${rsvp.name}.\n\n${statusLine}\n\n${event.title}\n${dt(event.startAt, event.timezone)}\n${where}\nPessoas: ${rsvp.partySize}\n\nDetalhes: ${appUrl}/eventos/${event.slug}\nCancelar: ${appUrl}/eventos/cancelar?token=${encodeURIComponent(cancelToken)}`,
        attachments:
          rsvp.status === "confirmed"
            ? [{ filename: "evento.ics", contentType: "text/calendar", content: buildIcs({ uid: `${event.id}@marciovitale.com.br`, title: event.title, start: event.startAt, end: event.endAt, location: where, url: `${appUrl}/eventos/${event.slug}` }) }]
            : undefined,
      });
    },
    "email.rsvp_promoted": async (row) => {
      const { rsvpId } = row.payload as { rsvpId: string };
      const [r] = await db
        .select({ rsvp: schema.eventRsvps, event: schema.events })
        .from(schema.eventRsvps)
        .innerJoin(schema.events, eq(schema.events.id, schema.eventRsvps.eventId))
        .where(eq(schema.eventRsvps.id, rsvpId));
      if (!r || r.rsvp.status !== "confirmed") return;
      await deliver({
        to: r.rsvp.emailNormalized,
        subject: `Vaga confirmada: ${r.event.title}`,
        text: `Olá, ${r.rsvp.name}.\n\nAbriu uma vaga e sua presença em "${r.event.title}" foi confirmada.\n${dt(r.event.startAt, r.event.timezone)}\n\n${appUrl}/eventos/${r.event.slug}`,
      });
    },
    "email.order_paid": async (row) => {
      const { orderId } = row.payload as { orderId: string };
      const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
      if (!o?.customerEmail) return;
      await deliver({
        to: o.customerEmail,
        subject: `Pagamento confirmado — pedido ${o.publicCode}`,
        text: `Recebemos a confirmação do pagamento do pedido ${o.publicCode} (${formatMoney(Number(o.totalMinor), o.currency)}).\n\nEntraremos em contato com os detalhes de envio.`,
      });
    },
    "checkout.reconcile": async (row) => {
      // Resultado incerto ao criar sessão: só a consulta ao provedor resolve. Sem gateway, falha e tenta depois.
      if (!gateway) throw new Error("gateway indisponível");
      const { orderId } = row.payload as { orderId: string };
      const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
      if (!o || !o.stripeCheckoutSessionId) {
        throw new Error("sessão desconhecida: requer verificação manual no painel Stripe (metadata.order_id)");
      }
      const s = await gateway.retrieveSession(o.stripeCheckoutSessionId);
      if (s.paymentStatus === "paid") await markOrderPaid(s, "reconcile");
    },
  };
}
