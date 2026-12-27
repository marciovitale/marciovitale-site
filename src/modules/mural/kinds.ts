/** As três formas de texto do mural. Cada uma tem o seu papel (ver components/mural/mural.css). */
export const MURAL_TYPES = ["song", "lyric", "poem"] as const;
export type MuralType = (typeof MURAL_TYPES)[number];

export const MURAL_KINDS: { type: MuralType; slug: string; plural: string; hint: string; vertical: "musica-composicao" | "pensamentos-poesias" }[] = [
  { type: "song", slug: "cancoes", plural: "Canções", hint: "música gravada, com link para ouvir", vertical: "musica-composicao" },
  { type: "lyric", slug: "letras", plural: "Letras", hint: "letra ainda sem gravação", vertical: "musica-composicao" },
  { type: "poem", slug: "poesias", plural: "Poesias", hint: "texto para ler", vertical: "pensamentos-poesias" },
];

export const isMuralType = (t: string): t is MuralType => (MURAL_TYPES as readonly string[]).includes(t);
