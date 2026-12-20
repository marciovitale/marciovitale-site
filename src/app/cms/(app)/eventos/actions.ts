"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { bool, guarded, invalidate, optInt, optStr, str, type ActionState } from "@/lib/cms/actions";
import { SLUG_RE } from "@/lib/slug";
import { createInvite } from "@/modules/events/service";
import { config } from "@/lib/config";

/** datetime-local (horário de Brasília) → UTC. */
function brt(v: string | null): Date | null {
  return v ? new Date(`${v}:00-03:00`) : null;
}

function values(fd: FormData) {
  const slug = str(fd, "slug", 96);
  if (!SLUG_RE.test(slug)) throw new Error("Slug inválido.");
  const startAt = brt(optStr(fd, "startAt"));
  if (!startAt) throw new Error("Início obrigatório.");
  return {
    slug,
    title: str(fd, "title", 200),
    summary: optStr(fd, "summary", 600),
    bodyMd: str(fd, "bodyMd", 50000),
    kind: str(fd, "kind", 30) || "exposicao",
    startAt,
    endAt: brt(optStr(fd, "endAt")),
    modality: str(fd, "modality", 20) || "presencial",
    venueName: optStr(fd, "venueName", 200),
    addressPublic: optStr(fd, "addressPublic", 300),
    onlineUrlPrivate: optStr(fd, "onlineUrlPrivate", 500),
    accessibility: optStr(fd, "accessibility", 500),
    capacity: optInt(fd, "capacity"),
    guestLimit: optInt(fd, "guestLimit") ?? 0,
    rsvpOpensAt: brt(optStr(fd, "rsvpOpensAt")),
    rsvpClosesAt: brt(optStr(fd, "rsvpClosesAt")),
    rsvpEnabled: bool(fd, "rsvpEnabled"),
    inviteOnly: bool(fd, "inviteOnly"),
    coverAssetId: optStr(fd, "coverAssetId", 36),
    coverAlt: optStr(fd, "coverAlt", 300),
  };
}

function friendly(e: unknown): ActionState {
  const m = e instanceof Error ? e.message : "Erro";
  if (/events_end_after_start/.test(m)) return { error: "O término deve ser depois do início." };
  if (/events_capacity_pos/.test(m)) return { error: "Capacidade deve ser maior que zero (ou vazia para ilimitada)." };
  if (/duplicate key/.test(m)) return { error: "Slug já usado." };
  return { error: m };
}

export async function createEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  try {
    id = await guarded("events:write", async (u) => {
      const [e] = await db.insert(schema.events).values(values(fd)).returning();
      await audit({ actorId: u.userId, action: "event.create", entityType: "event", entityId: e.id });
      return e.id;
    });
  } catch (e) {
    return friendly(e);
  }
  redirect(`/cms/eventos/${id}?ok=Evento criado como rascunho`);
}

export async function updateEvent(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("events:write", async (u) => {
      const v = values(fd);
      const status = str(fd, "status") as "draft" | "published" | "cancelled" | "completed";
      await db.update(schema.events).set({ ...v, status, updatedAt: new Date() }).where(eq(schema.events.id, id));
      await audit({ actorId: u.userId, action: "event.update", entityType: "event", entityId: id, diff: { status } });
    });
    invalidate("events");
    return { message: "Evento salvo. Avisos a inscritos sobre remarcação/cancelamento exigem envio aprovado (P1)." };
  } catch (e) {
    return friendly(e);
  }
}

export async function inviteAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const token = await guarded("events:write", async (u) => {
      const exp = brt(optStr(fd, "expiresAt"));
      const { token } = await createInvite(id, str(fd, "label", 120) || "Convidado", optInt(fd, "guestLimit") ?? 0, exp, u.userId);
      return token;
    });
    return { message: `Convite criado. Copie agora (não será exibido de novo): ${config().APP_URL}/convite/${token}` };
  } catch (e) {
    return friendly(e);
  }
}

export async function revokeInvite(eventId: string, inviteId: string): Promise<void> {
  await guarded("events:write", async (u) => {
    await db.update(schema.eventInvites).set({ revokedAt: new Date() }).where(and(eq(schema.eventInvites.id, inviteId), eq(schema.eventInvites.eventId, eventId)));
    await audit({ actorId: u.userId, action: "invite.revoked", entityType: "event", entityId: eventId, diff: { inviteId } });
  });
  redirect(`/cms/eventos/${eventId}?ok=Convite revogado`);
}
