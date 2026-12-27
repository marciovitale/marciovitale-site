import type { MetadataRoute } from "next";
import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { SITE_URL } from "@/lib/site";
import { VERTICALS } from "@/modules/content/verticals";
import { listPublicArtworks, listPublicCollections } from "@/modules/art/queries";
import { listEditions } from "@/modules/revista/queries";
import { listUpcomingEvents } from "@/modules/events/service";

/** Somente conteúdo publicado e autorizado (índice de busca = fonte publicada). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  const statics = ["/", "/sobre", "/galeria", "/mural", "/revista", "/visita", "/visita/destaques", "/visita/musica", "/visita/palavras", "/visita/gestao", "/visita/terraco", "/eventos", "/imprensa", "/contato", "/newsletter", ...VERTICALS.map((v) => v.path)];
  const [docs, arts, cols, evs, issues] = await Promise.all([
    db.select({ url: schema.searchDocuments.url, updatedAt: schema.searchDocuments.updatedAt }).from(schema.searchDocuments).where(eq(schema.searchDocuments.entityType, "content")),
    listPublicArtworks(),
    listPublicCollections(),
    listUpcomingEvents(),
    listEditions(),
  ]);
  return [
    ...statics.map((p) => ({ url: `${SITE_URL}${p}` })),
    ...docs.map((d) => ({ url: `${SITE_URL}${d.url}`, lastModified: d.updatedAt })),
    ...arts.map((a) => ({ url: `${SITE_URL}/galeria/obras/${a.slug}` })),
    ...cols.map((c) => ({ url: `${SITE_URL}/galeria/colecoes/${c.slug}` })),
    ...issues.map((e) => ({ url: `${SITE_URL}/revista/${e.slug}` })),
    ...evs.map((e) => ({ url: `${SITE_URL}/eventos/${e.slug}` })),
  ];
}
