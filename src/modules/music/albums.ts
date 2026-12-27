import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { listMuralContents, listPublished } from "@/modules/content/queries";
import { renderMarkdown } from "@/lib/markdown";

/**
 * Álbuns para o pavimento da música. Fonte: conteúdos publicados do tipo "music" em
 * Música & Composição, com o link do álbum no Spotify em "Link externo" e as letras no corpo. Sem letras no corpo, valem
 * as canções e letras do mural ligadas ao álbum.
 * Capa e título oficial vêm do oEmbed público do Spotify (sem chave de API).
 */
export type Album = {
  slug: string;
  title: string;
  spotifyId: string;
  spotifyUrl: string;
  cover: string | null;
  lyricsHtml: string;
  href: string;
};

const ALBUM_RE = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?album\/([A-Za-z0-9]{22})/;

export function spotifyAlbumId(url: unknown): string | null {
  return typeof url === "string" ? (ALBUM_RE.exec(url.trim())?.[1] ?? null) : null;
}

type OEmbed = { title?: string; thumbnail_url?: string };

const scdn = (u: unknown): string | undefined => (typeof u === "string" && u.startsWith("https://i.scdn.co/") ? u : undefined);

/** Falhas lançam erro para não ficarem em cache; quem chama trata. */
async function fetchOEmbed(id: string): Promise<OEmbed> {
  "use cache";
  cacheLife("days");
  cacheTag("spotify", `spotify:${id}`);
  const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/album/${id}`)}`, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; marciovitale-site)", accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`oEmbed ${res.status}`);
  const j = (await res.json()) as OEmbed;
  // Só aceita capas servidas pelo CDN do Spotify (liberado na CSP).
  return { title: typeof j.title === "string" ? j.title : undefined, thumbnail_url: scdn(j.thumbnail_url) };
}

async function albumOEmbed(id: string): Promise<OEmbed> {
  try {
    return await fetchOEmbed(id);
  } catch {
    return {};
  }
}

export async function listAlbums(limit = 12): Promise<Album[]> {
  const items = await listPublished({ vertical: "musica-composicao", type: "music", limit: 50 });
  const mural = (await listMuralContents()).reverse();
  const albums: Album[] = [];
  for (const c of items) {
    const id = spotifyAlbumId(c.meta?.externalUrl);
    if (!id) continue;
    // Capa salva no CMS (meta.coverUrl, CDN do Spotify) tem prioridade; senão, oEmbed.
    const saved = scdn(c.meta?.coverUrl);
    const oe = saved ? { thumbnail_url: saved } : await albumOEmbed(id);
    const lyrics = c.bodyMd.trim() || mural.filter((m) => m.meta?.album === c.slug).map((m) => `### ${m.title}\n\n${m.bodyMd}`).join("\n\n");
    albums.push({
      slug: c.slug,
      title: c.title || oe.title || "Álbum",
      spotifyId: id,
      spotifyUrl: `https://open.spotify.com/album/${id}`,
      cover: oe.thumbnail_url ?? null,
      lyricsHtml: lyrics ? renderMarkdown(lyrics, { preserveBreaks: true }) : "",
      href: `/musica-composicao/${c.slug}`,
    });
    if (albums.length >= limit) break;
  }
  return albums;
}
