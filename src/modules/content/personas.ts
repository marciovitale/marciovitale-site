import type { VerticalKey } from "./verticals";

/** Um Vitale para cada habilidade: a foto, a luz e os caminhos de cada uma (pedido do autor, 2026-12-27). */
export type Persona = {
  key: "musica" | "design" | "gestao" | "letras";
  title: string;
  description: string;
  vertical: VerticalKey;
  /** Retrato recortado, com fundo transparente. */
  portrait: { src: string; width: number; height: number; alt: string };
  /** Rosto em quadrado, para os botões de escolha. */
  face: string;
  links: { href: string; label: string }[];
};

export const PERSONAS: Persona[] = [
  {
    key: "musica",
    title: "Composição & Música",
    description: "Composições, guitarra, lançamentos, experimentações e bastidores musicais.",
    vertical: "musica-composicao",
    portrait: { src: "/media/vitale/musica.webp", width: 600, height: 934, alt: "Marcio Vitale sentado no chão, de chapéu preto e óculos brancos, abraçado a uma guitarra vermelha" },
    face: "/media/vitale/musica-rosto.webp",
    links: [{ href: "/musica-composicao", label: "Conhecer a música" }, { href: "/visita/musica", label: "Entrar na sala de música" }],
  },
  {
    key: "design",
    title: "Design e Criatividade",
    description: "Universos visuais construídos entre o traço manual, a criação digital, a geometria e o absurdo.",
    vertical: "design-ilustracao",
    portrait: { src: "/media/vitale/design.webp", width: 873, height: 1200, alt: "Marcio Vitale sorrindo, de braços cruzados, com camisa jeans sobre camiseta preta" },
    face: "/media/vitale/design-rosto.webp",
    links: [{ href: "/design-ilustracao", label: "Conhecer o design" }, { href: "/galeria", label: "Ver a galeria" }],
  },
  {
    key: "gestao",
    title: "Gestão e Tecnologia",
    description: "Reflexões e práticas sobre produto, estratégia, pessoas, agilidade, design e inteligência artificial.",
    vertical: "gestao-lideranca",
    portrait: { src: "/media/vitale/gestao.webp", width: 1100, height: 985, alt: "Marcio Vitale de terno preto e camiseta preta, olhando para a câmera" },
    face: "/media/vitale/gestao-rosto.webp",
    links: [{ href: "/gestao-lideranca", label: "Conhecer a gestão" }, { href: "/revista", label: "Ler a revista [IA]GORA?" }],
  },
  {
    key: "letras",
    title: "Letras e Poesias",
    description: "Palavras que nascem da observação, da inquietação e da liberdade de pensar.",
    vertical: "pensamentos-poesias",
    portrait: { src: "/media/vitale/letras.webp", width: 768, height: 1126, alt: "Marcio Vitale em preto e branco, de chapéu e sobretudo, pensativo, com a mão no rosto" },
    face: "/media/vitale/letras-rosto.webp",
    links: [{ href: "/pensamentos-poesias", label: "Ler os textos" }, { href: "/mural", label: "Abrir o mural" }],
  },
];

export const personaFor = (vertical: string) => PERSONAS.find((p) => p.vertical === vertical);
