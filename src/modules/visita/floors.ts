import "server-only";
import { and, desc, eq, like } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import { floorVoice, introLocator } from "./voices";
import { listFeaturedArtworks, listShowcaseArtworks, type PublicArtwork } from "@/modules/art/queries";
import { listPublished } from "@/modules/content/queries";
import { listAlbums } from "@/modules/music/albums";
import { listUpcomingEvents } from "@/modules/events/service";
import type { Floor, FloorRef, Side, WallItem } from "./types";

/** Perfil de artista confirmado pelo autor em 2026-12-20. */
export const SPOTIFY_ARTIST_ID = "4GgEMaqd6EhejgwumQU7JT";
const SPOTIFY_URL = `https://open.spotify.com/artist/${SPOTIFY_ARTIST_ID}`;

/** Ordem do prédio (do térreo ao terraço). Cada pavimento é uma seção do site. */
export const FLOORS: (FloorRef & { sub: string; wall: string })[] = [
  { slug: "terreo", name: "Térreo", title: "Lobby", sub: "boas-vindas, sobre e diretório", wall: "#f1efe9" },
  { slug: "destaques", name: "1º pavimento", title: "Obras em destaque", sub: "seleção curatorial do acervo", wall: "#efede7" },
  { slug: "musica", name: "2º pavimento", title: "Música & Composição", sub: "discografia e audição", wall: "#ebe9f0" },
  { slug: "palavras", name: "3º pavimento", title: "Palavras", sub: "livros, poesias e pensamentos", wall: "#efeae1" },
  { slug: "gestao", name: "4º pavimento", title: "Gestão & Liderança", sub: "serviços de Marcio Vitale e AI2 Company", wall: "#e8ebec" },
  { slug: "terraco", name: "Terraço", title: "Eventos & Nas redes", sub: "agenda e redes", wall: "#f2efe6" },
];

const alt = (i: number): Side => (i % 2 === 0 ? "L" : "R");
const plaque = (f: (typeof FLOORS)[number]): WallItem => ({ kind: "plaque", side: "R", d: 300, title: f.title, sub: `${f.name} · ${f.sub}` });

/** Até 14 obras cabem no corredor (paredes alternadas, sem sobreposição). */
const FEATURED_MAX = 14;
/** Capas quadradas de 300 px: até 10 álbuns sem sobreposição. */
const ALBUMS_MAX = 10;
const stepFor = (n: number) => (n > 1 ? Math.min(400, Math.floor((3450 - 650) / (n - 1))) : 400);

function artItem(a: PublicArtwork, i: number, all: PublicArtwork[]): WallItem {
  const img = a.images.find((m) => m.role === "front") ?? a.images[0] ?? null;
  const ratio = a.widthMm && a.heightMm ? a.widthMm / a.heightMm : img?.width && img?.height ? img.width / img.height : 0.8;
  const h = ratio > 1.3 ? 240 : 300;
  const w = Math.round(Math.max(160, Math.min(420, h * ratio)));
  const facts = [a.medium, a.creationYear ? String(a.creationYear) : null].filter(Boolean).join(" · ");
  const status = a.availability === "available" ? "disponível" : a.availability === "sold_out" ? "vendida" : a.availability === "reserved" ? "reservada" : "";
  return {
    kind: "art",
    side: alt(i),
    d: 650 + i * stepFor(all.length),
    w,
    h,
    title: a.title,
    caption: [facts, status].filter(Boolean).join(" · "),
    href: `/galeria/obras/${a.slug}`,
    img: img ? { url: img.url, alt: img.alt } : null,
    text: a.narrativeShort,
    audio: a.audio,
  };
}

/** Até 6 totens no salão final do 1º pavimento. */
const TOTEM_MAX = 6;

function totemItem(a: PublicArtwork, i: number, startD: number): WallItem {
  const img = a.images.find((m) => m.role === "front") ?? a.images[0] ?? null;
  const ratio = a.widthMm && a.heightMm ? a.widthMm / a.heightMm : img?.width && img?.height ? img.width / img.height : 0.8;
  // Peça em pé: altura fixa de ~1,3 m, largura proporcional (limitada ao acrílico).
  const h = 220;
  const w = Math.round(Math.max(130, Math.min(260, h * ratio)));
  const facts = [a.medium, a.creationYear ? String(a.creationYear) : null].filter(Boolean).join(" · ");
  return {
    kind: "art",
    side: alt(i),
    d: startD + Math.floor(i / 2) * 420,
    w,
    h,
    title: a.title,
    caption: facts,
    href: `/galeria/obras/${a.slug}`,
    img: img ? { url: img.url, alt: img.alt } : null,
    text: a.narrativeShort,
    audio: a.audio,
    totem: true,
  };
}

/** Molduras vazias rotuladas, só fora de produção, para avaliar a caminhada antes de haver destaques. */
function previewPlaceholders(): WallItem[] {
  const sizes = [[230, 300], [380, 260], [260, 260], [240, 320], [400, 280], [260, 330]];
  return sizes.map(([w, h], i) => ({ kind: "art", side: alt(i), d: 650 + i * 400, w, h, title: `Espaço para destaque ${i + 1}`, caption: "prévia · marque obras como destaque no CMS", href: null, img: null }));
}

/** Áudio de boas-vindas do andar (gerado pela ElevenLabs no build), na voz do andar. */
async function floorIntro(slug: string): Promise<{ url: string; voice: string } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const v = floorVoice(slug);
  const rows = await db
    .select({ url: schema.assets.url, loc: schema.assets.sourceLocator, credit: schema.assets.credit })
    .from(schema.assets)
    .where(and(like(schema.assets.sourceLocator, `floor-intro:${slug}:%`), eq(schema.assets.approved, true), eq(schema.assets.visibility, "public")))
    .orderBy(desc(schema.assets.createdAt))
    .limit(5);
  // Prefere a voz escolhida pelo autor; senão, a provisória mais recente.
  const a = rows.find((r) => r.loc === introLocator(slug, v.id)) ?? rows[0];
  if (!a?.url) return null;
  const voice = a.loc === introLocator(slug, v.id) ? v.name : (a.credit?.match(/\(([^,)]+)/)?.[1] ?? "provisória");
  return { url: a.url, voice };
}

export async function buildFloor(slug: string): Promise<Floor | null> {
  const f = FLOORS.find((x) => x.slug === slug);
  if (!f) return null;
  const items: WallItem[] = [plaque(f)];

  switch (slug) {
    case "terreo":
      items.push(
        { kind: "link", side: "L", d: 700, title: "Marcio Vitale", sub: "Arte, música, palavras e pensamento.", href: "/sobre", dark: true },
        { kind: "link", side: "R", d: 1100, title: "Sobre", sub: "trajetória e prática artística", href: "/sobre" },
        { kind: "link", side: "L", d: 1500, title: "Acervo completo", sub: "todas as obras, com filtros", href: "/galeria" },
        { kind: "link", side: "R", d: 1900, title: "Newsletter", sub: "novas obras, músicas e textos", href: "/newsletter" },
      );
      break;
    case "destaques": {
      const arts = await listFeaturedArtworks(FEATURED_MAX);
      if (arts.length) items.push(...arts.map(artItem));
      else if (process.env.VERCEL_ENV !== "production") items.push(...previewPlaceholders());
      else items.push({ kind: "link", side: "L", d: 800, title: "Em breve", sub: "a seleção de destaques está sendo preparada · ver acervo", href: "/galeria", dark: true });
      // Salão dos totens: obras só de apreciação, depois do último quadro.
      const last = items.reduce((m, x) => Math.max(m, x.d), 0);
      const shows = await listShowcaseArtworks(TOTEM_MAX);
      if (shows.length) items.push(...shows.map((a, i) => totemItem(a, i, last + 550)));
      else if (process.env.VERCEL_ENV !== "production")
        items.push(
          ...[0, 1].map((i): WallItem => ({ kind: "art", side: alt(i), d: last + 550, w: 170, h: 220, title: `Espaço para totem ${i + 1}`, caption: "prévia · marque “Só apreciação” no CMS para ocupar este totem", href: null, img: null, totem: true })),
        );
      break;
    }
    case "musica": {
      items.push({ kind: "link", side: "L", d: 700, title: "Discografia", sub: "lançamentos, créditos e letras", href: "/musica-composicao", dark: true });
      const albums = await listAlbums(ALBUMS_MAX);
      const walls: WallItem[] = albums.length
        ? albums.map((a, i) => ({ kind: "album", side: alt(i + 1), d: 0, title: a.title, albumId: a.spotifyId, url: a.spotifyUrl, cover: a.cover, lyricsHtml: a.lyricsHtml, href: a.href }))
        : process.env.VERCEL_ENV !== "production"
          ? [1, 2, 3, 4].map((n, i) => ({ kind: "album", side: alt(i + 1), d: 0, title: `Espaço para álbum ${n}`, albumId: null, url: SPOTIFY_URL, cover: null, lyricsHtml: "", href: null }))
          : [];
      const step = walls.length > 1 ? Math.min(420, Math.floor((3000 - 1050) / (walls.length - 1))) : 420;
      walls.forEach((w, i) => items.push({ ...w, d: 1050 + i * step }));
      items.push({ kind: "spotify", side: walls.length % 2 ? "L" : "R", d: 3350, artistId: SPOTIFY_ARTIST_ID, url: SPOTIFY_URL });
      break;
    }
    case "palavras": {
      const [books, poems] = await Promise.all([listPublished({ vertical: "autor-escritor", limit: 3 }), listPublished({ vertical: "pensamentos-poesias", limit: 3 })]);
      items.push(
        { kind: "link", side: "L", d: 700, title: "Autor & Escritor", sub: "livros, artigos e publicações", href: "/autor-escritor", dark: true },
        { kind: "link", side: "R", d: 1000, title: "Pensamentos & Poesias", sub: "ensaios curtos, poesias e aforismos", href: "/pensamentos-poesias", dark: true },
      );
      [...books, ...poems].forEach((c, i) => items.push({ kind: "link", side: alt(i), d: 1400 + i * 380, title: c.title, sub: c.summary ?? "", href: `/${c.vertical}/${c.slug}` }));
      break;
    }
    case "gestao":
      items.push(
        { kind: "tv", side: "L", d: 900, title: "AI2 Prospect Hunter", loop: "/media/ai2/prospect-hunter-1-loop.mp4", full: "/media/ai2/prospect-hunter-1.mp4", poster: "/media/ai2/prospect-hunter-1.jpg", cta: { href: "/gestao-lideranca", label: "Conheça a AI2" } },
        { kind: "link", side: "R", d: 1300, title: "Mentoria e liderança", sub: "temas, trajetória e frameworks", href: "/gestao-lideranca" },
        { kind: "tv", side: "R", d: 2100, title: "AI2 Prospect Hunter", loop: "/media/ai2/prospect-hunter-2-loop.mp4", full: "/media/ai2/prospect-hunter-2.mp4", poster: "/media/ai2/prospect-hunter-2.jpg", cta: { href: "/gestao-lideranca", label: "Conheça a AI2" } },
        { kind: "link", side: "L", d: 2500, title: "AI2 Company", sub: "inteligência que conecta, estratégia que transforma", href: "/gestao-lideranca", dark: true },
        { kind: "link", side: "L", d: 3000, title: "Contato", sub: "palestras, mentoria e projetos", href: "/contato" },
      );
      break;
    case "terraco": {
      const events = (await listUpcomingEvents()).slice(0, 4);
      items.push({ kind: "link", side: "L", d: 700, title: "Agenda", sub: "exposições, shows e palestras", href: "/eventos", dark: true });
      events.forEach((e, i) => items.push({ kind: "link", side: alt(i + 1), d: 1100 + i * 400, title: e.title, sub: "ver evento e confirmar presença", href: `/eventos/${e.slug}` }));
      items.push({ kind: "link", side: "R", d: 1100 + events.length * 400 + 300, title: "Nas redes", sub: "perfis oficiais e feed editorial", href: "/nas-redes", dark: true });
      break;
    }
  }
  const intro = await floorIntro(slug).catch(() => null);
  return { slug: f.slug, name: f.name, title: f.title, sub: f.sub, wall: f.wall, items, intro };
}
