import "server-only";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/lib/db";
import { displayTitle } from "@/modules/art/display";
import { floorVoice, introLocator } from "./voices";
import { getPublicCollection, listFeaturedArtworks, listShowcaseArtworks, type PublicArtwork } from "@/modules/art/queries";
import { bookCover, bookQuotes } from "@/modules/content/books";
import { listMuralContents, listPublished } from "@/modules/content/queries";
import { publicPathFor } from "@/modules/content/paths";
import { listAlbums } from "@/modules/music/albums";
import { listUpcomingEvents } from "@/modules/events/service";
import type { Floor, FloorRef, HoloWork, LedCollection, LedWork, Side, WallItem } from "./types";

/** Perfil de artista confirmado pelo autor em 2026-12-20. */
export const SPOTIFY_ARTIST_ID = "4GgEMaqd6EhejgwumQU7JT";
const SPOTIFY_URL = `https://open.spotify.com/artist/${SPOTIFY_ARTIST_ID}`;

/** Ordem do prédio (do térreo ao terraço). Cada pavimento é uma seção do site. */
export const FLOORS: (FloorRef & { sub: string; wall: string })[] = [
  { slug: "terreo", name: "Térreo", title: "Lobby", sub: "boas-vindas, sobre e diretório", wall: "#f1efe9" },
  { slug: "destaques", name: "1º pavimento", title: "Obras em destaque", sub: "seleção curatorial do acervo", wall: "#efede7" },
  { slug: "colecoes", name: "Mezanino", title: "Coleções", sub: "escolha qual coleção visitar", wall: "#eeece6" },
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
        { kind: "link", side: "L", d: 2300, title: "Coleções", sub: "escolha qual coleção visitar · Mezanino", href: "/visita/colecoes", dark: true },
      );
      break;
    case "destaques": {
      items.push(
        { kind: "link", side: "L", d: 300, title: "Escolha uma coleção", sub: "cada coleção tem a sua sala · Mezanino", href: "/visita/colecoes", dark: true, at: "elevator" },
        { kind: "link", side: "L", d: 300, title: "Acervo completo", sub: "todas as obras, com filtros", href: "/galeria", at: "elevator" },
      );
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
      items.push(...(await showpieces(items, null)));
      break;
    }
    case "colecoes": {
      const cols = await hallCollections(process.env.VERCEL_ENV !== "production");
      cols.forEach((c, i) =>
        items.push({
          kind: "link",
          side: alt(i),
          d: 750 + i * 520,
          title: c.title,
          sub: c.works ? `${c.works} ${c.works === 1 ? "obra" : "obras"} · entrar` : c.isPublic ? "em breve" : "rascunho · só na prévia",
          href: `/visita/colecoes/${c.slug}`,
          img: c.cover,
        }),
      );
      if (!cols.length) items.push({ kind: "link", side: "L", d: 800, title: "Em breve", sub: "as coleções estão sendo preparadas · ver acervo", href: "/galeria", dark: true });
      const after = 750 + Math.max(1, cols.length) * 520;
      items.push(
        { kind: "link", side: cols.length % 2 ? "R" : "L", d: after, title: "Obras em destaque", sub: "a seleção curatorial · 1º pavimento", href: "/visita/destaques" },
        { kind: "link", side: cols.length % 2 ? "L" : "R", d: after + 400, title: "Acervo completo", sub: "todas as obras, com filtros", href: "/galeria", dark: true },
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
      const [books, poems, mural] = await Promise.all([listPublished({ vertical: "autor-escritor", limit: 3 }), listPublished({ vertical: "pensamentos-poesias", limit: 3 }), listMuralContents()]);
      items.push(
        { kind: "link", side: "L", d: 700, title: "Autor & Escritor", sub: "livros, artigos e publicações", href: "/autor-escritor", dark: true },
        { kind: "link", side: "R", d: 1000, title: "Pensamentos & Poesias", sub: "ensaios curtos, poesias e aforismos", href: "/pensamentos-poesias", dark: true },
      );
      if (mural.length) items.push({ kind: "link", side: "L", d: 1300, title: "Mural", sub: "letras, canções e poesias", href: "/mural", dark: true });
      [...books, ...poems].forEach((c, i) => {
        const side = alt(mural.length ? i + 1 : i);
        const cover = c.type === "book" ? bookCover(c.meta) : null;
        const href = publicPathFor(c);
        // Livro com capa: a capa vai para a parede, com a primeira citação no painel.
        if (cover) items.push({ kind: "art", side, d: 1400 + i * 380, w: 193, h: 300, title: c.title, caption: c.summary ?? "", href, linkLabel: "Abrir a página do livro", img: { url: cover, alt: `Capa do livro ${c.title}` }, text: bookQuotes(c.bodyMd)[0]?.text ?? null });
        else items.push({ kind: "link", side, d: 1400 + i * 380, title: c.title, sub: c.summary ?? "", href });
      });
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

type HallCollection = { slug: string; title: string; isPublic: boolean; works: number; cover: string | null };

/** Coleções do salão: públicas (e, fora de produção, também as em rascunho), com nº de obras públicas e capa. */
async function hallCollections(includeDrafts: boolean): Promise<HallCollection[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const live = sql`a.is_public and a.status = 'published' and a.rights_status = 'cleared'`;
  const okAsset = sql`s.visibility = 'public' and s.approved and s.rights_status = 'cleared'`;
  const r = await db.execute<{ slug: string; title: string; is_public: boolean; works: number; cover: string | null }>(sql`
    select c.slug, c.title, c.is_public,
      (select count(*)::int from collection_artworks ca join artworks a on a.id = ca.artwork_id where ca.collection_id = c.id and ${live}) as works,
      coalesce(
        (select s.url from assets s where s.id = c.cover_asset_id and ${okAsset}),
        (select s.url from collection_artworks ca join artworks a on a.id = ca.artwork_id and ${live}
           join artwork_media m on m.artwork_id = a.id and m.role = 'front'
           join assets s on s.id = m.asset_id and ${okAsset}
         where ca.collection_id = c.id order by ca.position asc limit 1)
      ) as cover
    from collections c
    where c.is_public or ${includeDrafts}
    order by c.sort asc, c.title asc
    limit 12`);
  return r.rows.map((x) => ({ slug: x.slug, title: x.title, isPublic: x.is_public, works: Number(x.works), cover: x.cover }));
}

/** Obras por sala de coleção: 8 nas paredes longas e 4 nas duas paredes soltas (croqui do autor, 2026-12-27). */
export const ROOM_SIZE = 12;

/** Divide a coleção em salas equilibradas: 73 obras viram 7 salas de 10 ou 11, sem sobrar uma sala com uma obra só. */
export function roomSlice(total: number, room: number): { rooms: number; from: number; to: number } {
  const rooms = Math.max(1, Math.ceil(total / ROOM_SIZE));
  return { rooms, from: Math.floor((total * (room - 1)) / rooms), to: Math.floor((total * room) / rooms) };
}

/** Holograma central (obras da própria sala) e painel de LED (coleção à escolha do visitante). */
async function showpieces(items: WallItem[], slug: string | null): Promise<WallItem[]> {
  const works = items.flatMap((it): HoloWork[] => (it.kind === "art" && it.img ? [{ title: it.title, caption: it.caption, text: it.text ?? null, href: it.href, img: it.img, audio: it.audio ?? null }] : []));
  const collections = await ledCollections();
  const out: WallItem[] = [];
  if (works.length) out.push({ kind: "holo", side: "L", d: 0, title: "Holograma central", works });
  out.push({ kind: "led", side: "R", d: 0, title: "Painel de LED", collections, initial: collections.some((c) => c.slug === slug) ? slug! : LED_ALL });
  return out;
}

export const LED_ALL = "todas";

/** Coleções com obras públicas: uma coleção entra no painel assim que é publicada no CMS. */
async function ledCollections(): Promise<LedCollection[]> {
  const cols = await hallCollections(false);
  return cols.filter((c) => c.works > 0).map(({ slug, title, works }) => ({ slug, title, works }));
}

/** Obras que passam no painel de LED: só as públicas, de coleções públicas, com imagem de frente aprovada. */
export async function listLedWorks(collection: string): Promise<LedWork[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  type Row = { original_title: string | null; curatorial_title: string | null; approved_at: string | null; provisional_title: string | null; collection: string; year: number | null; url: string };
  const r = await db.execute<Row>(sql`
    select distinct on (c.sort, c.title, ca.position, a.id)
      a.original_title, a.curatorial_title, a.curatorial_title_approved_at as approved_at, a.provisional_title, c.title as collection, a.creation_year as year, s.url
    from collections c
    join collection_artworks ca on ca.collection_id = c.id
    join artworks a on a.id = ca.artwork_id and a.is_public and a.status = 'published' and a.rights_status = 'cleared'
    join artwork_media m on m.artwork_id = a.id and m.role = 'front'
    join assets s on s.id = m.asset_id and s.visibility = 'public' and s.approved and s.rights_status = 'cleared' and s.url is not null
    where c.is_public and (${collection} = ${LED_ALL} or c.slug = ${collection})
    order by c.sort, c.title, ca.position, a.id, m.position
    limit 1000`);
  return r.rows.map((x) => ({ title: displayTitle({ originalTitle: x.original_title, curatorialTitle: x.curatorial_title, curatorialTitleApprovedAt: x.approved_at, provisionalTitle: x.provisional_title }), collection: x.collection, year: x.year, url: x.url }));
}

/** Rascunho de coleção visto só na prévia: título e nada de obras não publicadas. */
async function draftCollection(slug: string): Promise<{ title: string } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("art");
  const [c] = await db.select({ title: schema.collections.title }).from(schema.collections).where(eq(schema.collections.slug, slug));
  return c ?? null;
}

/**
 * Sala de uma coleção no Mezanino. Coleções grandes se dividem em salas de até 12 obras,
 * na ordem da coleção, com passagem para a sala seguinte ao lado do painel de LED.
 */
export async function buildCollectionFloor(slug: string, room: number): Promise<Floor | null> {
  const preview = process.env.VERCEL_ENV !== "production";
  const col = await getPublicCollection(slug);
  const draft = !col && preview ? await draftCollection(slug) : null;
  if (!col && !draft) return null;
  const title = col?.title ?? draft!.title;
  const works = col?.artworks ?? [];
  const { rooms, from, to } = roomSlice(works.length, room);
  if (!Number.isInteger(room) || room < 1 || room > rooms) return null;
  const slice = works.slice(from, to);
  const base = `/visita/colecoes/${slug}`;
  const roomHref = (n: number) => (n === 1 ? base : `${base}/${n}`);
  const sub = rooms > 1 ? `coleção · sala ${room} de ${rooms}` : "coleção";

  const items: WallItem[] = [
    { kind: "plaque", side: "R", d: 300, title, sub: `Mezanino · ${sub}` },
    { kind: "link", side: "L", d: 300, title: "Salão das coleções", sub: "voltar e escolher outra coleção", href: "/visita/colecoes", dark: true, at: "elevator" },
  ];
  if (slice.length) items.push(...slice.map(artItem));
  else if (preview) items.push(...previewPlaceholders().map((x) => (x.kind === "art" ? { ...x, caption: "prévia · publique obras desta coleção no CMS" } : x)));
  else items.push({ kind: "link", side: "L", d: 800, title: "Em breve", sub: "as obras desta coleção estão sendo preparadas", href: "/galeria", dark: true });

  if (col?.flipbooks.length) items.push({ kind: "link", side: "L", d: 0, title: "Folhear o flipbook", sub: col.flipbooks[0].title, href: `/galeria/colecoes/${slug}`, at: "elevator" });
  if (col) items.push({ kind: "link", side: "R", d: 0, title: "Página da coleção", sub: "texto curatorial e todas as obras", href: `/galeria/colecoes/${slug}`, at: "elevator" });
  // Ao lado do painel: a próxima sala à direita e a anterior à esquerda. Na última, a próxima volta à primeira.
  if (rooms > 1) {
    items.push(room < rooms
      ? { kind: "link", side: "R", d: 0, title: `Sala ${room + 1} de ${rooms}`, sub: "seguir para a próxima sala", href: roomHref(room + 1), dark: true, at: "led" }
      : { kind: "link", side: "R", d: 0, title: `Sala 1 de ${rooms}`, sub: "recomeçar a coleção", href: base, dark: true, at: "led" });
    if (room > 1) items.push({ kind: "link", side: "L", d: 0, title: `Sala ${room - 1} de ${rooms}`, sub: "voltar à sala anterior", href: roomHref(room - 1), at: "led" });
  }
  items.push(...(await showpieces(items, slug)));

  return { slug: `colecao-${slug}`, name: "Mezanino", title: rooms > 1 ? `${title} · sala ${room}` : title, sub, wall: "#f4f2ec", items, intro: null, parent: "colecoes" };
}
