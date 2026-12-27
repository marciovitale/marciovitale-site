/** As seis verticais públicas. Textos-base do 05-CONTEUDO-E-IMPORTACAO.md (editáveis no CMS via site_settings). */
export type VerticalKey =
  | "design-ilustracao"
  | "musica-composicao"
  | "autor-escritor"
  | "pensamentos-poesias"
  | "gestao-lideranca"
  | "nas-redes";

export type ContentType = "page" | "article" | "poem" | "lyric" | "song" | "thought" | "book" | "music" | "project" | "case";

export const VERTICALS: {
  key: VerticalKey;
  code: string;
  title: string;
  description: string;
  path: string;
  types: ContentType[];
}[] = [
  {
    key: "design-ilustracao",
    code: "D01",
    title: "Design & Ilustração",
    description:
      "Universos visuais construídos entre o traço manual, a criação digital, a geometria e o absurdo. Explore coleções, projetos e obras disponíveis.",
    path: "/design-ilustracao",
    types: ["project", "article"],
  },
  {
    key: "musica-composicao",
    code: "M01",
    title: "Música & Composição",
    description: "Um espaço para composições, guitarra, lançamentos, experimentações e bastidores musicais.",
    path: "/musica-composicao",
    types: ["music", "song", "lyric", "article"],
  },
  {
    key: "autor-escritor",
    code: "A01",
    title: "Autor & Escritor",
    description: "Livros, artigos e ensaios sobre ideias, organizações, criatividade e transformação.",
    path: "/autor-escritor",
    types: ["book", "article"],
  },
  {
    key: "pensamentos-poesias",
    code: "P01",
    title: "Pensamentos & Poesias",
    description: "Palavras que nascem da observação, da inquietação e da liberdade de pensar.",
    path: "/pensamentos-poesias",
    types: ["poem", "thought"],
  },
  {
    key: "gestao-lideranca",
    code: "G01",
    title: "Gestão & Liderança",
    description: "Reflexões e práticas sobre produto, estratégia, pessoas, agilidade, design e inteligência artificial.",
    path: "/gestao-lideranca",
    types: ["article", "case", "project"],
  },
  {
    key: "nas-redes",
    code: "S01",
    title: "Nas Redes",
    description: "Encontre minhas publicações e canais oficiais em um só lugar.",
    path: "/nas-redes",
    types: [],
  },
];

export function verticalByKey(key: string) {
  return VERTICALS.find((v) => v.key === key);
}

export const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  page: "Página",
  article: "Artigo",
  poem: "Poesia",
  lyric: "Letra",
  song: "Canção",
  thought: "Pensamento",
  book: "Livro",
  music: "Música",
  project: "Projeto",
  case: "Case",
};
