import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "@/lib/db";
import { fillRecords, importCatalog, type Catalog } from "../../scripts/import-catalog";
import { resetDb } from "../fixtures/db";

const CONTENT = join(process.cwd(), "content-import");
const readCatalog = (slug: string) => JSON.parse(readFileSync(join(CONTENT, slug, "catalog.json"), "utf8")) as Catalog;

describe("import:catalog", () => {
  beforeEach(resetDb);

  it("importa Monsters By Vitale como rascunho, sem nada público nem à venda, e não duplica ao repetir", async () => {
    const dir = join(CONTENT, "monsters-by-vitale");
    await importCatalog(dir);
    await importCatalog(dir);

    const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, "monsters-by-vitale"));
    expect(collection).toMatchObject({ code: "MV-MO", isPublic: false });
    const arts = await db.select().from(schema.artworks);
    expect(arts).toHaveLength(39);
    expect(arts.every((a) => a.status === "draft" && !a.isPublic && a.rightsStatus === "pending" && !a.featured)).toBe(true);
    // O ano da assinatura não vira data da obra.
    expect(arts.every((a) => a.creationYear === null && a.creationDate === null && a.medium === null)).toBe(true);
    expect((await db.select().from(schema.assets)).every((a) => !a.approved)).toBe(true);
    expect(await db.select().from(schema.collectionArtworks)).toHaveLength(39);
    expect(await db.select().from(schema.skus)).toHaveLength(0);

    const untitled = arts.find((a) => a.inventoryCode === "MV-MO-P05");
    expect(untitled?.provisionalTitle).toBe("Sem título (MV-MO-P05)");
    expect(arts.find((a) => a.inventoryCode === "MV-MO-P03")?.provisionalTitle).toBe("Monstro");
  });

  it("preserva o que foi editado no CMS ao rodar de novo", async () => {
    const dir = join(CONTENT, "monsters-by-vitale");
    await importCatalog(dir);
    await db.update(schema.artworks).set({ originalTitle: "Título do autor" }).where(eq(schema.artworks.inventoryCode, "MV-MO-P05"));
    await db.update(schema.collections).set({ title: "Nome novo" }).where(eq(schema.collections.code, "MV-MO"));
    await importCatalog(dir);
    const [art] = await db.select().from(schema.artworks).where(eq(schema.artworks.inventoryCode, "MV-MO-P05"));
    const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.code, "MV-MO"));
    expect(art.originalTitle).toBe("Título do autor");
    expect(collection.title).toBe("Nome novo");
  });

  it("completa as fichas uma única vez, sem publicar nem desfazer edições do CMS", async () => {
    const dir = join(CONTENT, "monsters-by-vitale");
    await importCatalog(dir);
    const one = (code: string) => db.select().from(schema.artworks).where(eq(schema.artworks.inventoryCode, code)).then((r) => r[0]);
    await db.update(schema.artworks).set({ provisionalTitle: "Nome do autor", medium: "Nanquim" }).where(eq(schema.artworks.inventoryCode, "MV-MO-P06"));
    await fillRecords(dir);

    expect(await one("MV-MO-P05")).toMatchObject({ provisionalTitle: "Pinguim Laranja", creationYear: 2020, creationPrecision: "ano", medium: "Desenho digital", status: "draft", isPublic: false });
    expect(await one("MV-MO-P03")).toMatchObject({ provisionalTitle: "Monstro" });
    expect(await one("MV-MO-P06")).toMatchObject({ provisionalTitle: "Nome do autor", medium: "Nanquim" });
    // Sem assinatura visível: ano e assinatura continuam vazios.
    expect(await one("MV-MO-P39")).toMatchObject({ creationYear: null, creationDate: null, signature: null });
    const arts = await db.select().from(schema.artworks);
    expect(arts.every((a) => a.narrativeLong && a.seoDescription && a.colorTags.length > 0 && !a.isPublic && a.rightsStatus === "pending")).toBe(true);

    await db.update(schema.artworks).set({ narrativeLong: null }).where(eq(schema.artworks.inventoryCode, "MV-MO-P05"));
    await fillRecords(dir);
    expect((await one("MV-MO-P05")).narrativeLong).toBeNull();
  });

  it("mantém códigos e endereços da Geometria Caótica", async () => {
    await importCatalog(join(CONTENT, "geometria-caotica"));
    const arts = await db.select().from(schema.artworks);
    expect(arts).toHaveLength(73);
    expect(arts.find((a) => a.inventoryCode === "MV-GC-P06")).toMatchObject({ slug: "anatomia-das-conexoes", curatorialTitle: "Anatomia das Conexões", provisionalTitle: null });
    expect(arts.find((a) => a.inventoryCode === "MV-GC-P01")).toMatchObject({ slug: "geometria-caotica-registro-01", curatorialTitle: null, provisionalTitle: "Registro 01" });
  });

  it("importa a Coleção Procreate como rascunho completo, com origem registrada e sem venda", async () => {
    const dir = join(CONTENT, "procreate");
    for (let i = 0; i < 2; i++) {
      await importCatalog(dir);
      await fillRecords(dir);
    }
    const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, "procreate"));
    expect(collection).toMatchObject({ code: "MV-PR", title: "Coleção Procreate", isPublic: false });
    const arts = await db.select().from(schema.artworks);
    expect(arts).toHaveLength(44);
    expect(arts.every((a) => a.status === "draft" && !a.isPublic && a.rightsStatus === "pending" && a.creationYear && a.medium === "Desenho digital (Procreate)")).toBe(true);
    expect((await db.select().from(schema.assets)).every((a) => !a.approved)).toBe(true);
    expect(await db.select().from(schema.skus)).toHaveLength(0);

    const abstrato = arts.find((a) => a.inventoryCode === "MV-PR-P11");
    expect(abstrato?.provisionalTitle).toBe("Abstrato I - MMXXV");
    const facts = await db.select().from(schema.artworkFacts).where(eq(schema.artworkFacts.artworkId, abstrato!.id));
    const fact = (field: string) => facts.find((f) => f.field === field)?.value;
    expect(fact("titulo_no_arquivo")).toBe("Abstrato I - MMXXV");
    expect(fact("texto_na_obra")).toBeUndefined();
    expect(fact("arquivo_de_origem")).toContain("drive.google.com");
    expect(fact("tecnica_data_dimensoes")).toContain("2732 × 2048 px");
  });

  it("importa a Coleção Aleatória como rascunho em papel, agrupada por ano e sem venda", async () => {
    const dir = join(CONTENT, "colecao-aleatoria");
    for (let i = 0; i < 2; i++) {
      await importCatalog(dir);
      await fillRecords(dir);
    }
    const [collection] = await db.select().from(schema.collections).where(eq(schema.collections.slug, "colecao-aleatoria"));
    expect(collection).toMatchObject({ code: "MV-AL", title: "Coleção Aleatória", isPublic: false });
    const arts = await db.select().from(schema.artworks);
    expect(arts).toHaveLength(108);
    expect(arts.every((a) => a.status === "draft" && !a.isPublic && a.rightsStatus === "pending" && a.support === "Papel" && !a.techniqueTags.includes("digital-ipad"))).toBe(true);
    expect((await db.select().from(schema.assets)).every((a) => !a.approved)).toBe(true);
    expect(await db.select().from(schema.skus)).toHaveLength(0);

    // O núcleo de cada obra é o ano da assinatura; sem assinatura visível, o ano fica vazio.
    const links = await db.select().from(schema.collectionArtworks);
    const nucleusOf = new Map(links.map((l) => [l.artworkId, l.nucleus]));
    expect(arts.every((a) => nucleusOf.get(a.id) === (a.creationYear ? String(a.creationYear) : "Sem ano na assinatura"))).toBe(true);
    expect(arts.filter((a) => a.creationYear === null)).toHaveLength(6);
    expect(arts.find((a) => a.provisionalTitle === "Coletânea")).toMatchObject({ creationYear: 2019, signature: '"byVitale2017-2019 @marciovitale", na frente' });
  });

  it("recusa catálogo cuja coleção não existe", async () => {
    const dir = mkdtempSync(join(tmpdir(), "catalogo-"));
    writeFileSync(join(dir, "catalog.json"), JSON.stringify({ ...readCatalog("abstrato-absurdo"), collection: "inexistente" }));
    await expect(importCatalog(dir)).rejects.toThrow(/não encontrada/);
    expect(await db.select().from(schema.artworks)).toHaveLength(0);
  });

  it.each([["abstrato-absurdo", 169], ["art-e-abstrart-2019", 127], ["monsters-by-vitale", 39], ["procreate", 44], ["colecao-aleatoria", 108]] as const)("catálogo %s tem %i páginas em sequência, com descrição", (slug, total) => {
    const { records } = readCatalog(slug);
    expect(records.map((r) => r.id)).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    expect(records.every((r) => r.description.length > 10 && r.w > 0 && r.h > 0)).toBe(true);
    expect(records.every((r) => (r.reading ?? "").length > 40 && Boolean(r.title || r.proposedTitle) && !(r.title && r.proposedTitle))).toBe(true);
  });
});
