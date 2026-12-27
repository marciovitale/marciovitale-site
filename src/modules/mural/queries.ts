import "server-only";
import { spotifyUrl } from "@/modules/music/spotify";
import { listMuralContents, listPublished, type PublicContent } from "@/modules/content/queries";
import type { MuralType } from "./kinds";

export type MuralItem = {
  id: string;
  type: MuralType;
  slug: string;
  title: string;
  summary: string | null;
  bodyMd: string;
  tags: string[];
  publishedAt: Date | null;
  /** Data livre, como o autor lembra: "2019", "verão de 1998". */
  writtenAt: string | null;
  /** Parceria e créditos. Vazio = só Marcio Vitale. */
  credits: string | null;
  pinned: boolean;
  listenUrl: string | null;
  embedUrl: string | null;
  album: { slug: string; title: string } | null;
};

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function toMuralItem(c: PublicContent, albums: { slug: string; title: string }[] = []): MuralItem {
  const m = c.meta ?? {};
  const listen = text(m.externalUrl);
  return {
    id: c.id,
    type: c.type as MuralType,
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    bodyMd: c.bodyMd,
    tags: c.tags,
    publishedAt: c.publishedAt,
    writtenAt: text(m.writtenAt),
    credits: text(m.credits),
    pinned: m.pinned === true,
    listenUrl: listen?.startsWith("https://") ? listen : null,
    embedUrl: spotifyUrl(listen)?.embed ?? null,
    album: albums.find((a) => a.slug === m.album) ?? null,
  };
}

/** Tudo que está no mural: fixados primeiro, depois do mais recente ao mais antigo. */
export async function listMural(): Promise<MuralItem[]> {
  const [rows, albums] = await Promise.all([listMuralContents(), listPublished({ vertical: "musica-composicao", type: "music" })]);
  const items = rows.map((c) => toMuralItem(c, albums));
  return [...items.filter((i) => i.pinned), ...items.filter((i) => !i.pinned)];
}
