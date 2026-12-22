import { z } from "zod";

/** Página de flipbook como é gravada no banco. Compartilhado entre o editor (navegador) e o servidor. */
const caption = z.string().trim().max(200).nullable();
export const flipbookPageSchema = z.discriminatedUnion("kind", [
  /** `caption` null = título da obra. */
  z.object({ kind: z.literal("artwork"), artworkId: z.uuid(), caption, hideCaption: z.boolean() }),
  z.object({ kind: z.literal("image"), assetId: z.uuid(), caption }),
  /** Título e texto vazios = página em branco. */
  z.object({ kind: z.literal("text"), title: z.string().trim().max(120), body: z.string().trim().max(700) }),
]);
export type FlipbookPageSpec = z.infer<typeof flipbookPageSchema>;

export const flipbookInputSchema = z.object({
  title: z.string().trim().min(1, "Dê um título ao flipbook.").max(200),
  sort: z.number().int().min(0).max(999),
  pages: z.array(flipbookPageSchema).max(400, "Um flipbook aceita até 400 páginas."),
});
export type FlipbookInput = z.infer<typeof flipbookInputSchema>;

/** Dados de uma obra ou imagem usados para desenhar a página. `live` = pode aparecer no site. */
export type PageSource = { id: string; title: string; url: string | null; alt: string; live: boolean };

export type RenderedPage = { url: string | null; alt: string; caption: string | null; text?: { title: string; body: string } };

/** Converte a página gravada no que o leitor mostra, ou null se a obra/imagem não existe ou não tem arquivo. */
export function renderPage(p: FlipbookPageSpec, sources: Map<string, PageSource>): RenderedPage | null {
  if (p.kind === "text") return { url: null, alt: p.title || p.body.slice(0, 60) || "Página em branco", caption: null, text: { title: p.title, body: p.body } };
  const s = sources.get(p.kind === "artwork" ? p.artworkId : p.assetId);
  if (!s?.url) return null;
  if (p.kind === "image") return { url: s.url, alt: s.alt, caption: p.caption || null };
  return { url: s.url, alt: s.alt, caption: p.hideCaption ? null : p.caption || s.title };
}
