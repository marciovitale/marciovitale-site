import "server-only";
import { redirect } from "next/navigation";
import { currentSession, type SessionUser } from "@/lib/auth/session";
import { can, type Permission } from "@/lib/auth/rbac";

/** Para páginas do CMS: redireciona para login/MFA ou mostra 403. */
export async function pageUser(permission: Permission = "cms:read"): Promise<SessionUser> {
  const s = await currentSession();
  if (!s) redirect("/cms/login");
  if (!s.totpEnabled) redirect("/cms/mfa/configurar");
  if (!s.mfaVerified) redirect("/cms/mfa");
  if (!can(s.roles, permission)) redirect("/cms?erro=permissao");
  return s;
}
