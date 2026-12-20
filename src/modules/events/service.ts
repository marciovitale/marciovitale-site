import "server-only";
import { and, asc, eq, gte, ne, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { normalizeEmail } from "@/lib/slug";
import { audit } from "@/lib/audit";

export class RsvpError extends Error {
  constructor(public code: "closed" | "not_found" | "invite_required" | "invite_invalid" | "party_too_large", message: string) {
    super(message);
  }
}

export type PublicEvent = typeof schema.events.$inferSelect & { coverUrl: string | null };

function publicEventColumns() {
  return { e: schema.events, coverUrl: schema.assets.url, coverVis: schema.assets.visibility };
}

/** Eventos publicados futuros (fim ou início >= agora). Passados nunca aparecem como futuros. */
export async function listUpcomingEvents(): Promise<PublicEvent[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  const now = new Date();
  const rows = await db
    .select(publicEventColumns())
    .from(schema.events)
    .leftJoin(schema.assets, eq(schema.assets.id, schema.events.coverAssetId))
    .where(and(eq(schema.events.status, "published"), gte(sql`coalesce(${schema.events.endAt}, ${schema.events.startAt})`, now)))
    .orderBy(asc(schema.events.startAt));
  return rows.map((r) => ({ ...r.e, onlineUrlPrivate: null, coverUrl: r.coverVis === "public" ? r.coverUrl : null }));
}

export async function listPastEvents(): Promise<PublicEvent[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events");
  const now = new Date();
  const rows = await db
    .select(publicEventColumns())
    .from(schema.events)
    .leftJoin(schema.assets, eq(schema.assets.id, schema.events.coverAssetId))
    .where(and(sql`${schema.events.status} in ('published','completed')`, sql`coalesce(${schema.events.endAt}, ${schema.events.startAt}) < ${now}`))
    .orderBy(sql`${schema.events.startAt} desc`)
    .limit(20);
  return rows.map((r) => ({ ...r.e, onlineUrlPrivate: null, coverUrl: r.coverVis === "public" ? r.coverUrl : null }));
}

export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("events", `event:${slug}`);
  const [r] = await db
    .select(publicEventColumns())
    .from(schema.events)
    .leftJoin(schema.assets, eq(schema.assets.id, schema.events.coverAssetId))
    .where(and(eq(schema.events.slug, slug), sql`${schema.events.status} in ('published','cancelled','completed')`));
  return r ? { ...r.e, onlineUrlPrivate: null, coverUrl: r.coverVis === "public" ? r.coverUrl : null } : null;
}

export type RsvpInput = { name: string; email: string; partySize: number; accessibilityNotes?: string | null; inviteToken?: string | null; newsletterOptIn?: boolean };

/**
 * RSVP com controle de capacidade: trava a linha do evento (FOR UPDATE), soma confirmados
 * e decide confirmado/lista de espera. Mesmo e-mail repetido é idempotente.
 */
export async function rsvp(slug: string, input: RsvpInput, now = new Date()) {
  const email = normalizeEmail(input.email);
  return db.transaction(async (tx) => {
    const [event] = await tx.select().from(schema.events).where(eq(schema.events.slug, slug)).for("update");
    if (!event || event.status !== "published") throw new RsvpError("not_found", "Evento não encontrado.");
    if (!event.rsvpEnabled) throw new RsvpError("closed", "Este evento não recebe confirmações pelo site.");
    if ((event.rsvpOpensAt && now < event.rsvpOpensAt) || (event.rsvpClosesAt && now > event.rsvpClosesAt) || now > (event.endAt ?? event.startAt)) {
      throw new RsvpError("closed", "As confirmações estão encerradas.");
    }
    let inviteId: string | null = null;
    let guestLimit = event.guestLimit;
    if (input.inviteToken) {
      const [inv] = await tx.select().from(schema.eventInvites).where(and(eq(schema.eventInvites.tokenHash, hashToken(input.inviteToken)), eq(schema.eventInvites.eventId, event.id)));
      if (!inv || inv.revokedAt || (inv.expiresAt && inv.expiresAt < now)) throw new RsvpError("invite_invalid", "Convite inválido, expirado ou revogado.");
      inviteId = inv.id;
      guestLimit = inv.guestLimit;
    } else if (event.inviteOnly) {
      throw new RsvpError("invite_required", "Este evento é apenas para convidados.");
    }
    if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > guestLimit + 1) {
      throw new RsvpError("party_too_large", `Você pode confirmar até ${guestLimit} acompanhante(s).`);
    }

    const [existing] = await tx.select().from(schema.eventRsvps).where(and(eq(schema.eventRsvps.eventId, event.id), eq(schema.eventRsvps.emailNormalized, email)));
    if (existing && existing.status !== "cancelled") return { rsvp: existing, cancelToken: null as string | null, event, created: false };

    const [{ taken }] = await tx
      .select({ taken: sql<number>`coalesce(sum(${schema.eventRsvps.partySize}), 0)::int` })
      .from(schema.eventRsvps)
      .where(and(eq(schema.eventRsvps.eventId, event.id), eq(schema.eventRsvps.status, "confirmed")));
    const fits = event.capacity == null || Number(taken) + input.partySize <= event.capacity;
    const status = fits ? "confirmed" : "waitlisted";
    const cancelToken = randomToken();
    const values = {
      eventId: event.id,
      inviteId,
      name: input.name.trim(),
      emailNormalized: email,
      partySize: input.partySize,
      accessibilityNotes: input.accessibilityNotes ?? null,
      status: status as "confirmed" | "waitlisted",
      cancelTokenHash: hashToken(cancelToken),
      updatedAt: new Date(),
    };
    const [row] = existing
      ? await tx.update(schema.eventRsvps).set(values).where(eq(schema.eventRsvps.id, existing.id)).returning()
      : await tx.insert(schema.eventRsvps).values(values).returning();
    await tx
      .insert(schema.outbox)
      .values({ topic: "email.rsvp", payload: { rsvpId: row.id, cancelToken }, dedupeKey: `email.rsvp:${row.id}:${row.updatedAt.getTime()}` })
      .onConflictDoNothing();
    await audit({ action: `rsvp.${status}`, entityType: "event", entityId: event.id, diff: { rsvpId: row.id, partySize: input.partySize } }, tx);
    return { rsvp: row, cancelToken, event, created: true };
  });
}

/** Cancela e promove a lista de espera em ordem de chegada, enquanto couber. */
export async function cancelRsvp(cancelToken: string) {
  return db.transaction(async (tx) => {
    const [r] = await tx.select().from(schema.eventRsvps).where(eq(schema.eventRsvps.cancelTokenHash, hashToken(cancelToken))).for("update");
    if (!r) return { outcome: "not_found" as const, promoted: 0 };
    if (r.status === "cancelled") return { outcome: "already" as const, promoted: 0 };
    const [event] = await tx.select().from(schema.events).where(eq(schema.events.id, r.eventId)).for("update");
    await tx.update(schema.eventRsvps).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.eventRsvps.id, r.id));
    let promoted = 0;
    if (r.status === "confirmed") {
      const [{ taken }] = await tx
        .select({ taken: sql<number>`coalesce(sum(${schema.eventRsvps.partySize}), 0)::int` })
        .from(schema.eventRsvps)
        .where(and(eq(schema.eventRsvps.eventId, event.id), eq(schema.eventRsvps.status, "confirmed")));
      let free = event.capacity == null ? Infinity : event.capacity - Number(taken);
      const waiting = await tx.select().from(schema.eventRsvps).where(and(eq(schema.eventRsvps.eventId, event.id), eq(schema.eventRsvps.status, "waitlisted"))).orderBy(asc(schema.eventRsvps.createdAt));
      for (const w of waiting) {
        if (w.partySize > free) break; // FIFO estrito: não fura fila
        await tx.update(schema.eventRsvps).set({ status: "confirmed", updatedAt: new Date() }).where(eq(schema.eventRsvps.id, w.id));
        await tx.insert(schema.outbox).values({ topic: "email.rsvp_promoted", payload: { rsvpId: w.id }, dedupeKey: `email.rsvp_promoted:${w.id}` }).onConflictDoNothing();
        free -= w.partySize;
        promoted++;
      }
    }
    await audit({ action: "rsvp.cancelled", entityType: "event", entityId: event.id, diff: { rsvpId: r.id, promoted } }, tx);
    return { outcome: "cancelled" as const, promoted };
  });
}

export async function eventCapacityStatus(eventId: string) {
  const [row] = await db
    .select({
      confirmed: sql<number>`coalesce(sum(case when ${schema.eventRsvps.status} = 'confirmed' then ${schema.eventRsvps.partySize} else 0 end), 0)::int`,
      waitlisted: sql<number>`coalesce(sum(case when ${schema.eventRsvps.status} = 'waitlisted' then ${schema.eventRsvps.partySize} else 0 end), 0)::int`,
    })
    .from(schema.eventRsvps)
    .where(and(eq(schema.eventRsvps.eventId, eventId), ne(schema.eventRsvps.status, "cancelled")));
  return { confirmed: Number(row?.confirmed ?? 0), waitlisted: Number(row?.waitlisted ?? 0) };
}

export async function createInvite(eventId: string, label: string, guestLimit: number, expiresAt: Date | null, actorId: string) {
  const token = randomToken();
  const [inv] = await db.insert(schema.eventInvites).values({ eventId, label, guestLimit, expiresAt, tokenHash: hashToken(token) }).returning();
  await audit({ actorId, action: "invite.created", entityType: "event", entityId: eventId, diff: { inviteId: inv.id } });
  return { invite: inv, token };
}

export async function inviteByToken(token: string) {
  const [inv] = await db
    .select({ inv: schema.eventInvites, slug: schema.events.slug, title: schema.events.title, status: schema.events.status })
    .from(schema.eventInvites)
    .innerJoin(schema.events, eq(schema.events.id, schema.eventInvites.eventId))
    .where(eq(schema.eventInvites.tokenHash, hashToken(token)));
  if (!inv || inv.status !== "published") return null;
  const valid = !inv.inv.revokedAt && (!inv.inv.expiresAt || inv.inv.expiresAt > new Date());
  return { valid, label: inv.inv.label, guestLimit: inv.inv.guestLimit, slug: inv.slug, title: inv.title };
}
