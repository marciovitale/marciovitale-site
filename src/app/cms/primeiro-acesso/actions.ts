"use server";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { hashPassword, safeEqual } from "@/lib/crypto";
import { createSession } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { normalizeEmail } from "@/lib/slug";
import type { ActionState } from "@/lib/cms/actions";

/**
 * Cria a PRIMEIRA conta (OWNER) pelo site. Só funciona enquanto não existe nenhum usuário
 * e com o código de configuração (SETUP_TOKEN, variável de ambiente). Depois disso fica desligada.
 */
export async function bootstrapOwner(_: ActionState, fd: FormData): Promise<ActionState> {
  const ip = clientIp(await headers());
  if (!(await rateLimit(`bootstrap:${ip}`, 5, 900))) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const expected = process.env.SETUP_TOKEN ?? "";
  const parsed = z
    .object({
      token: z.string().min(1).max(200),
      name: z.string().trim().min(2).max(120),
      email: z.string().email(),
      password: z.string().min(14, "A senha precisa ter pelo menos 14 caracteres.").max(200),
      confirm: z.string(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  const d = parsed.data;
  if (d.password !== d.confirm) return { error: "As senhas não conferem." };
  if (expected.length < 32 || !safeEqual(d.token.trim(), expected)) {
    await audit({ action: "auth.bootstrap_denied", entityType: "user" });
    return { error: "Código de configuração inválido." };
  }
  const passwordHash = await hashPassword(d.password);
  const userId = await db.transaction(async (tx) => {
    // Serializa tentativas concorrentes; só a primeira com a tabela vazia vence.
    await tx.execute(sql`select pg_advisory_xact_lock(424242)`);
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.users);
    if (n > 0) return null;
    const [u] = await tx.insert(schema.users).values({ email: normalizeEmail(d.email), name: d.name, passwordHash }).returning();
    await tx.insert(schema.userRoles).values({ userId: u.id, role: "OWNER" });
    await audit({ actorId: u.id, action: "user.owner_bootstrap_web", entityType: "user", entityId: u.id }, tx);
    return u.id;
  });
  if (!userId) return { error: "A conta de administrador já foi criada. Use a tela de login." };
  await createSession(userId, false);
  redirect("/cms/mfa/configurar");
}
