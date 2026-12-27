import sanitizeHtml from "sanitize-html";

const DROP = /subscription-widget|button-wrapper|image-link-expand|poll-embed|digest-post-embed|install-substack-app/;
const KEEP = ["p", "br", "strong", "em", "b", "i", "u", "s", "sup", "sub", "blockquote", "aside", "ul", "ol", "li", "h2", "h3", "a", "code", "pre", "hr", "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "th", "td"];

const text = (html: string) => sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();

/**
 * HTML da newsletter (Substack ou Markdown do CMS) → HTML limpo e com hierarquia regular para a revista.
 * Sai o que é da plataforma (assinatura, botões). As palavras do autor não mudam.
 *  - "seção" (h2) = título h1/h2 ou qualquer título logo depois de um separador; os demais viram h3;
 *  - caixas de destaque viram <aside>; citações em destaque viram <blockquote>.
 */
export function cleanIssueHtml(raw: string): string {
  // 1ª passada: limpa e usa as classes da plataforma. O <div> fica só para dar para remover o bloco inteiro.
  const marked = sanitizeHtml(raw, {
    allowedTags: [...KEEP, "h1", "div"],
    allowedAttributes: { a: ["href", "rel", "target"], img: ["src", "alt"], div: ["class"], p: ["class"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
    exclusiveFilter: (f) => DROP.test(f.attribs.class ?? "") || f.tag === "form" || f.tag === "button" || (f.tag === "img" && !f.attribs.src),
    transformTags: {
      div: (tagName, attribs) => {
        const c = attribs.class ?? "";
        return { tagName: /callout-block/.test(c) ? "aside" : /pullquote/.test(c) ? "blockquote" : tagName, attribs };
      },
      // O link em volta da imagem só abre a própria imagem na plataforma.
      a: (_, attribs): sanitizeHtml.Tag => (/image-link/.test(attribs.class ?? "") ? { tagName: "span", attribs: {} } : { tagName: "a", attribs: { href: attribs.href ?? "", rel: "noopener noreferrer", target: "_blank" } }),
      h4: "h3",
      h5: "h3",
      h6: "h3",
    },
  });
  // 2ª passada: tira os <div> e as classes que sobraram.
  const plain = sanitizeHtml(marked, {
    allowedTags: [...KEEP, "h1"],
    allowedAttributes: { a: ["href", "rel", "target"], img: ["src", "alt"] },
    allowedSchemes: ["https", "http", "mailto"],
  });
  return plain
    .replace(/(<hr\s*\/?>\s*)?<h([123])>([\s\S]*?)<\/h\2>/g, (_, hr, level, inner) => {
      if (!text(inner)) return "";
      const tag = hr || level !== "3" ? "h2" : "h3";
      return `<${tag}>${inner}</${tag}>`;
    })
    .replace(/<(p|aside|blockquote|figure)>(\s|&nbsp;|<br\s*\/?>)*<\/\1>/g, "")
    .replace(/(\s*<hr\s*\/?>\s*)+$/, "")
    .trim();
}

/** Primeira imagem do texto: vira capa quando a edição não traz outra. */
export function firstImage(html: string): { url: string; alt: string } | null {
  const tag = html.match(/<img\b[^>]*>/)?.[0];
  const src = tag?.match(/\bsrc="([^"]+)"/)?.[1];
  return src ? { url: src.replace(/&amp;/g, "&"), alt: tag!.match(/\balt="([^"]*)"/)?.[1] ?? "" } : null;
}

/** Tira do corpo a imagem que já está na capa e na abertura (a plataforma a repete no início do texto). */
export function withoutLeadImage(html: string): string {
  return html.replace(/^\s*(?:<figure>(?:(?!<\/figure>)[\s\S])*<img\b[^>]*>(?:(?!<\/figure>)[\s\S])*<\/figure>|<p>\s*<img\b[^>]*>\s*<\/p>|<img\b[^>]*>)/, "").trim();
}
