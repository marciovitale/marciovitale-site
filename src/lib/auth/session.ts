import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/lib/db";
import { hashToken, randomToken } from "@/lib/crypto";
import { can, ForbiddenError, UnauthorizedError, type Permission, type Role } from "./rbac";

export const SESSION_COOKIE = "mv_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type SessionUser = {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  roles: Role[];
  mfaVerified: boolean;
  totpEnabled: boolean;
};

export async function createSession(userId: string, mfaVerified: boolean) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(schema.sessions).values({ tokenHash: hashToken(token), userId, mfaVerified, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function markSessionMfa(sessionId: string) {
  await db.update(schema.sessions).set({ mfaVerified: true }).where(eq(schema.sessions.id, sessionId));
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db
      .update(schema.sessions)
      .set({ revokedAt: new Date() })
      .where(eq(schema.sessions.tokenHash, hashToken(token)));
  }
  jar.delete(SESSION_COOKIE);
}

export async function sessionFromToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await db
    .select({
      sessionId: schema.sessions.id,
      userId: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      mfaVerified: schema.sessions.mfaVerified,
      totpEnabled: schema.users.totpEnabled,
      status: schema.users.status,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(
      and(
        eq(schema.sessions.tokenHash, hashToken(token)),
        gt(schema.sessions.expiresAt, new Date()),
        isNull(schema.sessions.revokedAt),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row || row.status !== "active") return null;
  const roles = await db
    .select({ role: schema.userRoles.role })
    .from(schema.userRoles)
    .where(eq(schema.userRoles.userId, row.userId));
  return { ...row, roles: roles.map((r) => r.role) };
}

export async function currentSession(): Promise<SessionUser | null> {
  const jar = await cookies();
  return sessionFromToken(jar.get(SESSION_COOKIE)?.value);
}

/**
 * Exige sessão autenticada e com MFA concluído. OWNER sem TOTP configurado só
 * pode acessar a tela de configuração de MFA (tratado pelas páginas do CMS).
 */
export async function requireUser(permission: Permission = "cms:read"): Promise<SessionUser> {
  const s = await currentSession();
  if (!s) throw new UnauthorizedError();
  if (!s.mfaVerified) throw new UnauthorizedError();
  if (!can(s.roles, permission)) throw new ForbiddenError(permission);
  return s;
}
