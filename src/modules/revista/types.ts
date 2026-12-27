/** Nome que vai no alto da capa. É o nome da newsletter do autor. */
export const MAGAZINE = "[IA]GORA?";

export type Cover = { url: string; alt: string };

/** "edicao" = número da newsletter; "artigo" = texto avulso do autor, no mesmo formato, sem o nome da revista na capa. */
export type EditionKind = "edicao" | "artigo";

/** Uma edição da revista: um texto da newsletter, com o HTML já limpo (ver html.ts). */
export type Edition = {
  kind: EditionKind;
  slug: string;
  title: string;
  dek: string | null;
  /** ISO. */
  date: string | null;
  cover: Cover | null;
  html: string;
  /** Publicação original, quando existe. */
  source: { label: string; url: string } | null;
};
