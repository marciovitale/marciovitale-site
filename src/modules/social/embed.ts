/**
 * Publicações das redes no site, só pelos players e incorporações oficiais de cada rede (sem API privada, sem scraping).
 * Módulo puro: usado pela página pública, pelo CMS e pelos testes.
 */
export type PostRef = { url: string; embed: string | null; postedAt: Date | null };

const IG_POST = /^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,40})(?:\/|$)/;
const IG_PROFILE = /^\/([\w.]{1,30})\/?$/;
const LI_POST = /(?:urn:li:|-)(activity|share|ugcPost)[:-](\d{15,22})(?!\d)/;
/** Artigos e newsletters: páginas públicas que o LinkedIn não deixa incorporar; entram como cartão com link. */
const LI_ARTICLE = /^\/(?:pulse|newsletters)\/[^/]+\/?$/;
const SPOTIFY = /^\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show)\/([A-Za-z0-9]{22})(?:\/|$)/;
const SPOTIFY_ARTIST = /^\/(?:intl-[a-z-]+\/)?artist\/([A-Za-z0-9]{22})(?:\/|$)/;
const YT_ID = /^[\w-]{11}$/;

function parse(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && !u.username && !u.port ? u : null;
  } catch {
    return null;
  }
}

function onHost(u: URL, host: string) {
  return u.hostname === host || u.hostname.endsWith(`.${host}`);
}

/** O LinkedIn grava o horário da publicação nos bits altos do identificador. */
function linkedinDate(id: string): Date | null {
  const ms = Number(BigInt(id) >> BigInt(22));
  return ms > Date.UTC(2010, 0, 1) && ms < Date.now() + 86_400_000 ? new Date(ms) : null;
}

/**
 * Reconhece o link de uma publicação na rede da conta. Redes sem incorporação devolvem `embed: null`
 * (viram cartão com link). Devolve null quando o link não é de uma publicação dessa rede.
 */
export function parsePost(provider: string, accountUrl: string, raw: string): PostRef | null {
  const u = parse(raw);
  if (!u) return null;
  if (provider === "instagram") {
    const m = onHost(u, "instagram.com") ? IG_POST.exec(u.pathname) : null;
    if (!m) return null;
    const url = `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/`;
    return { url, embed: `${url}embed/captioned/`, postedAt: null };
  }
  if (provider === "linkedin") {
    if (onHost(u, "linkedin.com") && LI_ARTICLE.test(u.pathname)) return { url: `https://www.linkedin.com${u.pathname}`, embed: null, postedAt: null };
    const m = onHost(u, "linkedin.com") ? LI_POST.exec(decodeURIComponentSafe(u.pathname)) : null;
    if (!m) return null;
    const urn = `urn:li:${m[1]}:${m[2]}`;
    return { url: `https://www.linkedin.com/feed/update/${urn}/`, embed: `https://www.linkedin.com/embed/feed/update/${urn}`, postedAt: linkedinDate(m[2]) };
  }
  if (provider === "spotify") {
    const m = u.hostname === "open.spotify.com" ? SPOTIFY.exec(u.pathname.replace(/^\/embed\//, "/")) : null;
    if (!m) return null;
    return { url: `https://open.spotify.com/${m[1]}/${m[2]}`, embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0`, postedAt: null };
  }
  if (provider === "youtube") {
    const id = u.hostname === "youtu.be" ? u.pathname.slice(1) : onHost(u, "youtube.com") || onHost(u, "youtube-nocookie.com") ? (u.searchParams.get("v") ?? /^\/(?:shorts|live|embed)\/([^/]+)/.exec(u.pathname)?.[1]) : null;
    if (!id || !YT_ID.test(id)) return null;
    return { url: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube-nocookie.com/embed/${id}`, postedAt: null };
  }
  const account = parse(accountUrl);
  if (!account || !onHost(u, account.hostname.replace(/^www\./, "")) || u.pathname === "/" || u.pathname.replace(/\/$/, "") === account.pathname.replace(/\/$/, "")) return null;
  return { url: u.toString(), embed: null, postedAt: null };
}

function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Feed do perfil que a própria rede mantém atualizado. null quando a rede não oferece (ex.: LinkedIn pessoal). */
export function profileFeed(provider: string, accountUrl: string): string | null {
  const u = parse(accountUrl);
  if (!u) return null;
  if (provider === "instagram") {
    const m = onHost(u, "instagram.com") ? IG_PROFILE.exec(u.pathname) : null;
    return m ? `https://www.instagram.com/${m[1]}/embed/` : null;
  }
  if (provider === "spotify") {
    const m = u.hostname === "open.spotify.com" ? SPOTIFY_ARTIST.exec(u.pathname) : null;
    return m ? `https://open.spotify.com/embed/artist/${m[1]}?utm_source=generator&theme=0` : null;
  }
  if (provider === "youtube") {
    // A lista de envios de um canal UC… é sempre UU…; endereço com @nome não traz o identificador.
    const m = onHost(u, "youtube.com") ? /^\/channel\/UC([\w-]{22})(?:\/|$)/.exec(u.pathname) : null;
    return m ? `https://www.youtube-nocookie.com/embed/videoseries?list=UU${m[1]}` : null;
  }
  return null;
}

/** Aceita links soltos, um por linha, e também o código "Incorporar" copiado da rede. */
export function extractLinks(text: string): string[] {
  const found = text.match(/https:\/\/[^\s"'<>]+/g) ?? [];
  return [...new Set(found.map((s) => s.replaceAll("&amp;", "&").replace(/[),.;]+$/, "")))];
}
