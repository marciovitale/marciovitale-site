export const SITE_URL = (process.env.APP_URL ?? "https://www.marciovitale.com.br").replace(/\/$/, "");
export const SITE_NAME = "Marcio Vitale";
export const TAGLINE = "Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.";

export function absoluteUrl(path: string) {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function formatDate(d: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: "long" }) {
  if (!d) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...opts }).format(new Date(d));
}
