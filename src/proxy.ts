import { NextResponse, type NextRequest } from "next/server";

/**
 * Checagem otimista: sem cookie de sessão, /cms redireciona para o login.
 * A autorização real é feita no servidor (requireUser) em cada página e ação.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isPublicCms = pathname === "/cms/login" || pathname === "/cms/primeiro-acesso";
  if (pathname.startsWith("/cms") && !isPublicCms && !req.cookies.has("mv_session")) {
    return NextResponse.redirect(new URL("/cms/login", req.url));
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/cms")) {
    res.headers.set("x-robots-tag", "noindex, nofollow");
    res.headers.set("cache-control", "no-store");
  }
  return res;
}

export const config = { matcher: ["/cms/:path*"] };
