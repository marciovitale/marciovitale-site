/** Tipos compartilhados entre o servidor (montagem dos pavimentos) e o cliente (caminhada 3D). */
export type Side = "L" | "R";

export type WallItem =
  | { kind: "plaque"; side: Side; d: number; title: string; sub: string }
  | {
      kind: "art";
      side: Side;
      d: number;
      w: number;
      h: number;
      title: string;
      caption: string;
      href: string | null;
      img: { url: string; alt: string } | null;
      /** Texto curatorial curto. */
      text?: string | null;
      /** Áudio gravado da audiodescrição, quando existir. */
      audio?: string | null;
      /** Só apreciação: exibida num totem de acrílico no meio do salão, nunca à venda. */
      totem?: boolean;
      /** Rótulo do link do painel (padrão: "Ficha completa da obra"). */
      linkLabel?: string;
    }
  | {
      kind: "link";
      side: Side;
      d: number;
      title: string;
      sub: string;
      href: string;
      dark?: boolean;
      /** Com capa, vira um portal emoldurado (ex.: entrada de uma coleção no salão das coleções). */
      img?: string | null;
      /** Na sala das obras: parede do elevador ou ao lado do painel de LED. */
      at?: "elevator" | "led";
    }
  /** Painel de LED da parede do fundo. A presença dele define a planta "sala das obras". */
  | { kind: "led"; side: Side; d: number; title: string; collections: LedCollection[]; initial: string }
  /** Holograma central: passa pelas obras da sala, com a descrição logo abaixo. */
  | { kind: "holo"; side: Side; d: number; title: string; works: HoloWork[] }
  | { kind: "tv"; side: Side; d: number; title: string; loop: string; full: string; poster: string; cta: { href: string; label: string } }
  | { kind: "spotify"; side: Side; d: number; artistId: string; url: string }
  | {
      kind: "album";
      side: Side;
      d: number;
      title: string;
      /** null = espaço reservado (prévia sem álbuns cadastrados). */
      albumId: string | null;
      url: string;
      cover: string | null;
      lyricsHtml: string;
      href: string | null;
    };

export type LedCollection = { slug: string; title: string; works: number };
export type LedWork = { title: string; collection: string; year: number | null; url: string };
export type HoloWork = { title: string; caption: string; text: string | null; href: string | null; img: { url: string; alt: string }; audio: string | null };

export type Floor = {
  slug: string;
  name: string;
  title: string;
  sub: string;
  wall: string;
  items: WallItem[];
  /** Boas-vindas faladas do andar (ElevenLabs), quando já geradas. */
  intro?: { url: string; voice: string } | null;
  /** Andar do elevador a que esta sala pertence (salas de coleção ficam no Mezanino). */
  parent?: string;
};

export type FloorRef = { slug: string; name: string; title: string };
