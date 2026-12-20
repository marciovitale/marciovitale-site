export type Role = "OWNER" | "EDITOR" | "PUBLISHER" | "COMMERCE" | "EVENT_MANAGER" | "SUPPORT" | "ANALYST" | "VIEWER";

export type Permission =
  | "content:write"
  | "content:publish"
  | "art:write"
  | "art:publish"
  | "commerce:price"
  | "commerce:orders"
  | "commerce:refund"
  | "commerce:certify"
  | "events:write"
  | "events:rsvps"
  | "audience:read"
  | "social:write"
  | "social:publish"
  | "contacts:read"
  | "analytics:read"
  | "admin:users"
  | "admin:audit"
  | "cms:read";

const MATRIX: Record<Role, Permission[] | "*"> = {
  OWNER: "*",
  EDITOR: ["cms:read", "content:write", "art:write", "events:write", "social:write"],
  PUBLISHER: ["cms:read", "content:write", "content:publish", "art:write", "art:publish", "social:write", "social:publish"],
  COMMERCE: ["cms:read", "commerce:price", "commerce:orders", "commerce:certify"],
  EVENT_MANAGER: ["cms:read", "events:write", "events:rsvps"],
  SUPPORT: ["cms:read", "contacts:read", "commerce:orders"],
  ANALYST: ["cms:read", "analytics:read"],
  VIEWER: ["cms:read"],
};

export function can(roles: readonly Role[], permission: Permission): boolean {
  return roles.some((r) => {
    const perms = MATRIX[r];
    return perms === "*" || perms.includes(permission);
  });
}

/** Ninguém concede papel que não possui, e ninguém altera os próprios papéis. */
export function canGrantRole(actorRoles: readonly Role[], actorId: string, targetUserId: string, role: Role): boolean {
  if (actorId === targetUserId) return false;
  if (!can(actorRoles, "admin:users")) return false;
  return actorRoles.includes("OWNER") || actorRoles.includes(role);
}

export class ForbiddenError extends Error {
  constructor(public permission: string) {
    super(`forbidden: ${permission}`);
  }
}
export class UnauthorizedError extends Error {
  constructor() {
    super("unauthorized");
  }
}
