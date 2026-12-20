import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { normalizeEmail } from "@/lib/slug";

export const NEWSLETTER_CONSENT_VERSION = "2026-12-v1";
export const NEWSLETTER_TOPICS = ["arte", "musica", "escrita", "poesia", "lideranca", "eventos"] as const;

/** Double opt-in: cria/renova inscrição pendente e enfileira e-mail de confirmação. */
export async function subscribe(emailRaw: string, topics: string[], source = "site") {
  const email = normalizeEmail(emailRaw);
  const cleanTopics = topics.filter((t) => (NEWSLETTER_TOPICS as readonly string[]).includes(t));
  const confirmToken = randomToken();
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(schema.subscribers).where(eq(schema.subscribers.email, email)).for("update");
    await tx.insert(schema.consents).values({ email, purpose: "newsletter", version: NEWSLETTER_CONSENT_VERSION, granted: true, source });
    if (existing?.status === "confirmed") {
      await tx.update(schema.subscribers).set({ topics: cleanTopics.length ? cleanTopics : existing.topics }).where(eq(schema.subscribers.id, existing.id));
      return { status: "already_confirmed" as const };
    }
    if (existing) {
      await tx
        .update(schema.subscribers)
        .set({ status: "pending", topics: cleanTopics, confirmTokenHash: hashToken(confirmToken), consentVersion: NEWSLETTER_CONSENT_VERSION, unsubscribedAt: null })
        .where(eq(schema.subscribers.id, existing.id));
    } else {
      await tx.insert(schema.subscribers).values({
        email,
        topics: cleanTopics,
        confirmTokenHash: hashToken(confirmToken),
        unsubscribeTokenHash: hashToken(randomToken()),
        consentVersion: NEWSLETTER_CONSENT_VERSION,
        source,
      });
    }
    await tx
      .insert(schema.outbox)
      .values({ topic: "email.newsletter_confirm", payload: { email, confirmToken }, dedupeKey: `email.newsletter_confirm:${hashToken(confirmToken)}` })
      .onConflictDoNothing();
    return { status: "pending" as const };
  });
}

export async function confirmSubscription(token: string) {
  const unsubscribeToken = randomToken();
  const res = await db
    .update(schema.subscribers)
    .set({ status: "confirmed", confirmedAt: new Date(), confirmTokenHash: null, unsubscribeTokenHash: hashToken(unsubscribeToken) })
    .where(eq(schema.subscribers.confirmTokenHash, hashToken(token)))
    .returning({ id: schema.subscribers.id, email: schema.subscribers.email });
  if (!res[0]) return null;
  await db
    .insert(schema.outbox)
    .values({ topic: "email.newsletter_welcome", payload: { email: res[0].email, unsubscribeToken }, dedupeKey: `email.newsletter_welcome:${res[0].id}:${Date.now()}` })
    .onConflictDoNothing();
  return res[0];
}

/** Revogação: interrompe marketing e preserva o registro do consentimento. */
export async function unsubscribe(token: string) {
  const res = await db
    .update(schema.subscribers)
    .set({ status: "unsubscribed", unsubscribedAt: new Date() })
    .where(eq(schema.subscribers.unsubscribeTokenHash, hashToken(token)))
    .returning({ email: schema.subscribers.email });
  if (!res[0]) return false;
  await db.insert(schema.consents).values({ email: res[0].email, purpose: "newsletter", version: NEWSLETTER_CONSENT_VERSION, granted: false, source: "unsubscribe_link" });
  return true;
}

export async function createContactRequest(input: { name: string; email: string; kind: string; subject: string; message: string }) {
  const [row] = await db
    .insert(schema.contactRequests)
    .values({ ...input, email: normalizeEmail(input.email) })
    .returning({ id: schema.contactRequests.id });
  return row;
}
