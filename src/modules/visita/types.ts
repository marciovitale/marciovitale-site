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
      /** Texto curatorial curto (lido na audiodescrição quando não houver áudio gravado). */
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
    }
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
