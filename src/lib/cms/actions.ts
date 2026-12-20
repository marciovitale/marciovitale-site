import "server-only";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser, type SessionUser } from "@/lib/auth/session";
import { ForbiddenError, UnauthorizedError, type Permission } from "@/lib/auth/rbac";

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;

/** Toda server action do CMS passa por aqui: autentica, autoriza e normaliza erros. */
export async function guarded<T>(permission: Permission, fn: (u: SessionUser) => Promise<T>): Promise<T> {
  let user: SessionUser;
  try {
    user = await requireUser(permission);
  } catch (e) {
    if (e instanceof UnauthorizedError) redirect("/cms/login");
    if (e instanceof ForbiddenError) throw new Error("Permissão insuficiente para esta ação.");
    throw e;
  }
  return fn(user);
}

export function invalidate(...tags: string[]) {
  for (const t of tags) revalidateTag(t, { expire: 0 });
}

export function str(fd: FormData, key: string, max = 20000): string {
  return String(fd.get(key) ?? "").slice(0, max).trim();
}

export function optStr(fd: FormData, key: string, max = 20000): string | null {
  const v = str(fd, key, max);
  return v === "" ? null : v;
}

export function optInt(fd: FormData, key: string): number | null {
  const v = str(fd, key, 20);
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error(`${key} deve ser um número inteiro`);
  return n;
}

export function bool(fd: FormData, key: string): boolean {
  return fd.get(key) === "on" || fd.get(key) === "true";
}
