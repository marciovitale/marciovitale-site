"use server";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { decrypt, encrypt, verifyPassword, verifyTotp } from "@/lib/crypto";
import { createSession, currentSession, destroySession, markSessionMfa } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { normalizeEmail } from "@/lib/slug";
import type { ActionState } from "@/lib/cms/actions";

const DUMMY_HASH = "scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA$" + "A".repeat(86);

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: "Informe e-mail e senha." };
  const email = normalizeEmail(parsed.data.email);
  const ip = clientIp(await headers());
  const okIp = await rateLimit(`login-ip:${ip}`, 20, 900);
  const okAcct = await rateLimit(`login-acct:${email}`, 5, 900);
  if (!okIp || !okAcct) return { error: "Muitas tentativas. Aguarde 15 minutos." };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  // Verificação em tempo constante mesmo sem usuário (evita enumeração).
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || user.status !== "active") {
    await audit({ action: "auth.login_failed", entityType: "user", entityId: user?.id ?? null });
    return { error: "E-mail ou senha inválidos." };
  }
  await createSession(user.id, false);
  await audit({ actorId: user.id, action: "auth.password_ok", entityType: "user", entityId: user.id });
  redirect(user.totpEnabled ? "/cms/mfa" : "/cms/mfa/configurar");
}

export async function verifyMfa(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await currentSession();
  if (!s) redirect("/cms/login");
  if (!(await rateLimit(`mfa:${s.userId}`, 6, 300))) return { error: "Muitas tentativas. Aguarde 5 minutos." };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, s.userId));
  if (!user.totpSecretEnc) redirect("/cms/mfa/configurar");
  if (!verifyTotp(decrypt(user.totpSecretEnc), String(fd.get("code") ?? "").trim())) {
    await audit({ actorId: s.userId, action: "auth.mfa_failed", entityType: "user", entityId: s.userId });
    return { error: "Código inválido." };
  }
  await markSessionMfa(s.sessionId);
  await audit({ actorId: s.userId, action: "auth.login", entityType: "user", entityId: s.userId });
  redirect("/cms");
}

export async function enrollMfa(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await currentSession();
  if (!s) redirect("/cms/login");
  if (s.totpEnabled) redirect("/cms/mfa");
  const secret = String(fd.get("secret") ?? "");
  const code = String(fd.get("code") ?? "").trim();
  if (!/^[A-Z2-7]{32}$/.test(secret)) return { error: "Segredo inválido. Recarregue a página." };
  if (!verifyTotp(secret, code)) return { error: "Código não confere. Verifique o horário do celular e tente de novo." };
  await db.update(schema.users).set({ totpSecretEnc: encrypt(secret), totpEnabled: true, updatedAt: new Date() }).where(eq(schema.users.id, s.userId));
  await markSessionMfa(s.sessionId);
  await audit({ actorId: s.userId, action: "auth.mfa_enrolled", entityType: "user", entityId: s.userId });
  redirect("/cms");
}

export async function logout() {
  await destroySession();
  redirect("/cms/login");
}
