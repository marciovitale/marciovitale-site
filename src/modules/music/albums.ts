import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { listPublished } from "@/modules/content/queries";
import { renderMarkdown } from "@/lib/markdown";

/**
 * Álbuns para o pavimento da música. Fonte: conteúdos publicados do tipo "music" em
 * Música & Composição, com o link do álbum no Spotify em "Link externo" e as letras no corpo.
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

async function albumOEmbed(id: string): Promise<OEmbed> {
  "use cache";
  cacheLife("days");
  cacheTag("spotify", `spotify:${id}`);
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/album/${id}`)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return {};
    const j = (await res.json()) as OEmbed;
    // Só aceita capas servidas pelo CDN do Spotify (liberado na CSP).
    const thumb = typeof j.thumbnail_url === "string" && j.thumbnail_url.startsWith("https://i.scdn.co/") ? j.thumbnail_url : undefined;
    return { title: typeof j.title === "string" ? j.title : undefined, thumbnail_url: thumb };
  } catch {
    return {};
  }
}

export async function listAlbums(limit = 12): Promise<Album[]> {
  const items = await listPublished({ vertical: "musica-composicao", type: "music", limit: 50 });
  const albums: Album[] = [];
  for (const c of items) {
    const id = spotifyAlbumId(c.meta?.externalUrl);
    if (!id) continue;
    const oe = await albumOEmbed(id);
    albums.push({
      slug: c.slug,
      title: c.title || oe.title || "Álbum",
      spotifyId: id,
      spotifyUrl: `https://open.spotify.com/album/${id}`,
      cover: oe.thumbnail_url ?? null,
      lyricsHtml: c.bodyMd.trim() ? renderMarkdown(c.bodyMd, { preserveBreaks: true }) : "",
      href: `/musica-composicao/${c.slug}`,
    });
    if (albums.length >= limit) break;
  }
  return albums;
}
