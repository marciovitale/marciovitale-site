import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/rbac";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export function requestId(req?: Request): string {
  return req?.headers.get("x-vercel-id") ?? crypto.randomUUID();
}

export function errorResponse(err: unknown, rid: string) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: { code: err.code, message: err.message, fields: err.fields }, requestId: rid }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: { code: "validation_error", message: "Dados inválidos", fields }, requestId: rid }, { status: 422 });
  }
  if (err instanceof UnauthorizedError) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Autenticação necessária" }, requestId: rid }, { status: 401 });
  }
  if (err instanceof ForbiddenError) {
    return NextResponse.json({ error: { code: "forbidden", message: "Permissão insuficiente" }, requestId: rid }, { status: 403 });
  }
  console.error(JSON.stringify({ level: "error", requestId: rid, message: err instanceof Error ? err.message : String(err) }));
  return NextResponse.json({ error: { code: "internal_error", message: "Erro interno" }, requestId: rid }, { status: 500 });
}

export async function handle(req: Request, fn: (rid: string) => Promise<Response>): Promise<Response> {
  const rid = requestId(req);
  try {
    const res = await fn(rid);
    res.headers.set("x-request-id", rid);
    res.headers.set("cache-control", "no-store");
    return res;
  } catch (err) {
    return errorResponse(err, rid);
  }
}

/** Proteção CSRF para mutações: exige Origin/Referer do próprio site (ou ausência em chamadas server-to-server sem cookie). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin") ?? (req.headers.get("referer") ? new URL(req.headers.get("referer")!).origin : null);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin) throw new HttpError(403, "csrf", "Origem ausente");
  const o = new URL(origin);
  const allowed = new Set([new URL(process.env.APP_URL ?? "http://localhost:3000").host, host ?? ""]);
  if (!allowed.has(o.host)) throw new HttpError(403, "csrf", "Origem não permitida");
}

export async function readJson(req: Request, maxBytes = 32_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "payload_too_large", "Requisição muito grande");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "invalid_json", "JSON inválido");
  }
}
