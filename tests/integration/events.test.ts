import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { cancelRsvp, createInvite, eventCapacityStatus, rsvp, RsvpError } from "@/modules/events/service";
import { resetDb } from "../fixtures/db";

async function makeEvent(over: Partial<typeof schema.events.$inferInsert> = {}) {
  const [e] = await db
    .insert(schema.events)
    .values({ slug: `ev-${Math.random().toString(36).slice(2, 8)}`, title: "Vernissage de teste", startAt: new Date(Date.now() + 7 * 86400_000), status: "published", capacity: 10, guestLimit: 1, ...over })
    .returning();
  return e;
}

describe("eventos: RSVP", () => {
  beforeEach(resetDb);

  it("última vaga concorrente: capacidade nunca é ultrapassada", async () => {
    const e = await makeEvent({ capacity: 5, guestLimit: 0 });
    const attempts = Array.from({ length: 20 }, (_, i) => rsvp(e.slug, { name: `P${i}`, email: `p${i}@example.test`, partySize: 1 }));
    const res = await Promise.all(attempts);
    expect(res.filter((r) => r.rsvp.status === "confirmed")).toHaveLength(5);
    expect(res.filter((r) => r.rsvp.status === "waitlisted")).toHaveLength(15);
    expect((await eventCapacityStatus(e.id)).confirmed).toBe(5);
  });

  it("mesmo e-mail é idempotente; acompanhantes respeitam limite", async () => {
    const e = await makeEvent();
    const a = await rsvp(e.slug, { name: "Ana", email: "Ana@Example.test", partySize: 2 });
    const b = await rsvp(e.slug, { name: "Ana", email: "ana@example.test ", partySize: 2 });
    expect(b.created).toBe(false);
    expect(b.rsvp.id).toBe(a.rsvp.id);
    await expect(rsvp(e.slug, { name: "Bia", email: "bia@example.test", partySize: 3 })).rejects.toBeInstanceOf(RsvpError);
  });

  it("cancelamento promove lista de espera em ordem", async () => {
    const e = await makeEvent({ capacity: 1, guestLimit: 0 });
    const first = await rsvp(e.slug, { name: "A", email: "a@example.test", partySize: 1 });
    const second = await rsvp(e.slug, { name: "B", email: "b@example.test", partySize: 1 });
    expect(second.rsvp.status).toBe("waitlisted");
    const c = await cancelRsvp(first.cancelToken!);
    expect(c.promoted).toBe(1);
    const [b] = await db.select().from(schema.eventRsvps).where(eq(schema.eventRsvps.id, second.rsvp.id));
    expect(b.status).toBe("confirmed");
  });

  it("evento só para convidados: convite revogado ou expirado não confirma", async () => {
    const e = await makeEvent({ inviteOnly: true });
    await expect(rsvp(e.slug, { name: "X", email: "x@example.test", partySize: 1 })).rejects.toMatchObject({ code: "invite_required" });
    const { invite, token } = await createInvite(e.id, "Convite teste", 1, null, "00000000-0000-0000-0000-000000000000");
    const ok = await rsvp(e.slug, { name: "X", email: "x@example.test", partySize: 2, inviteToken: token });
    expect(ok.rsvp.status).toBe("confirmed");
    await db.update(schema.eventInvites).set({ revokedAt: new Date() }).where(eq(schema.eventInvites.id, invite.id));
    await expect(rsvp(e.slug, { name: "Y", email: "y@example.test", partySize: 1, inviteToken: token })).rejects.toMatchObject({ code: "invite_invalid" });
  });

  it("evento passado ou rascunho não recebe RSVP", async () => {
    const past = await makeEvent({ startAt: new Date(Date.now() - 86400_000) });
    await expect(rsvp(past.slug, { name: "A", email: "a@example.test", partySize: 1 })).rejects.toMatchObject({ code: "closed" });
    const draft = await makeEvent({ status: "draft" });
    await expect(rsvp(draft.slug, { name: "A", email: "a@example.test", partySize: 1 })).rejects.toMatchObject({ code: "not_found" });
  });
});
