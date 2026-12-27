import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db, schema } from "@/lib/db";
import { createContent, publishNow } from "@/modules/content/service";
import { cmsEditions } from "@/modules/revista/queries";
import { importMagazine } from "../../scripts/import-magazine";
import { resetDb } from "../fixtures/db";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const article = (slug: string, meta: Record<string, unknown>) => createContent({ type: "article", vertical: "autor-escritor", slug, title: slug, bodyMd: "## Seção\n\nTexto.", meta }, null);

describe("revista pelo CMS", () => {
  beforeEach(resetDb);

  it("só entra artigo publicado e marcado, com a data e o link originais", async () => {
    const issue = await article("edicao", { magazine: true, magazineDate: "2026-03-10", externalUrl: "https://www.linkedin.com/pulse/x", externalLabel: "LinkedIn" });
    const plain = await article("artigo-comum", {});
    await publishNow(plain.id, null);
    expect(await cmsEditions()).toEqual([]);
    await publishNow(issue.id, null);
    expect(await cmsEditions()).toMatchObject([{ slug: "edicao", date: "2026-03-10T15:00:00.000Z", cover: null, source: { label: "LinkedIn", url: "https://www.linkedin.com/pulse/x" } }]);
  });

  it("capa sem aprovação não vai para o site", async () => {
    const base = { mime: "image/webp", bytes: 1, visibility: "public" as const, url: "https://x.public.blob.vercel-storage.com/a.webp" };
    const [asset] = await db.insert(schema.assets).values({ ...base, originalFilename: "a.webp", checksumSha256: "a".repeat(64), storageKey: "a.webp", approved: false }).returning();
    const c = await article("edicao", { magazine: true, magazineCoverId: asset.id });
    await publishNow(c.id, null);
    expect((await cmsEditions())[0].cover).toBeNull();
    await db.update(schema.assets).set({ approved: true, rightsStatus: "cleared" });
    expect((await cmsEditions())[0].cover?.url).toBe(base.url);
  });

  it("importa os textos do LinkedIn uma vez só, com data original e tipo, sem desfazer o que o CMS mudou", async () => {
    await importMagazine();
    const first = await cmsEditions();
    expect(first.filter((e) => e.kind === "edicao").map((e) => e.slug)).toEqual(["ia-low-code-e-o-efeito-excel"]);
    expect(first.filter((e) => e.kind === "artigo")).toHaveLength(6);
    expect(first.every((e) => e.source?.url.startsWith("https://www.linkedin.com/pulse/") && !e.html.includes("Falta aqui"))).toBe(true);
    const [row] = await db.select().from(schema.contents).where(eq(schema.contents.slug, "o-futuro-do-presente"));
    expect(row.publishedAt?.toISOString()).toBe("2025-06-15T15:00:00.000Z");
    await db.update(schema.contents).set({ status: "archived", publishedVersionId: null }).where(eq(schema.contents.id, row.id));
    await importMagazine();
    expect((await cmsEditions()).map((e) => e.slug)).not.toContain("o-futuro-do-presente");
    expect(await db.select().from(schema.contents)).toHaveLength(7);
  });
});
