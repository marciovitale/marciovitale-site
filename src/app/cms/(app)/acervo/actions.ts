"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { bool, guarded, invalidate, optInt, optStr, str, type ActionState } from "@/lib/cms/actions";
import { randomToken } from "@/lib/crypto";
import { SLUG_RE, slugify } from "@/lib/slug";
import { upsertSearchDocument, removeSearchDocument } from "@/modules/search/service";
import { displayTitle } from "@/modules/art/display";

function err(e: unknown): ActionState {
  const m = e instanceof Error ? e.message : "Erro";
  if (/artworks_public_requires_rights/.test(m)) return { error: "Para tornar pública, a obra precisa estar com status Publicada e direitos Liberados." };
  if (/duplicate key/.test(m)) return { error: "Código de inventário ou slug já existe." };
  if (/hotspot_bounds/.test(m)) return { error: "Coordenadas do detalhe devem estar entre 0 e 1." };
  return { error: m };
}

async function nextInventoryCode() {
  const year = new Date().getUTCFullYear();
  const rows = await db.execute<{ n: number }>(
    // Ano de REGISTRO, não de criação da obra.
    (await import("drizzle-orm")).sql`select count(*)::int n from artworks where inventory_code like ${`BV-${year}-%`}`,
  );
  return `BV-${year}-${String(Number(rows.rows[0]?.n ?? 0) + 1).padStart(4, "0")}`;
}

function fieldsFrom(fd: FormData) {
  return {
    originalTitle: optStr(fd, "originalTitle", 200),
    curatorialTitle: optStr(fd, "curatorialTitle", 200),
    provisionalTitle: optStr(fd, "provisionalTitle", 200),
    creationDate: optStr(fd, "creationDate", 60),
    creationPrecision: optStr(fd, "creationPrecision", 30),
    creationYear: optInt(fd, "creationYear"),
    medium: optStr(fd, "medium", 200),
    support: optStr(fd, "support", 200),
    grammage: optStr(fd, "grammage", 40),
    widthMm: optInt(fd, "widthMm"),
    heightMm: optInt(fd, "heightMm"),
    signature: optStr(fd, "signature", 300),
    verso: optStr(fd, "verso", 300),
    condition: optStr(fd, "condition", 500),
    provenance: optStr(fd, "provenance", 1000),
    privateLocation: optStr(fd, "privateLocation", 300),
    narrativeShort: optStr(fd, "narrativeShort", 600),
    narrativeLong: optStr(fd, "narrativeLong", 10000),
    techniqueTags: fd.getAll("techniqueTags").map(String).slice(0, 5),
    seoDescription: optStr(fd, "seoDescription", 300),
  };
}

export async function createArtworkAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  try {
    id = await guarded("art:write", async (u) => {
      const f = fieldsFrom(fd);
      const code = await nextInventoryCode();
      const base = slugify(f.originalTitle ?? f.provisionalTitle ?? f.curatorialTitle ?? code) || code.toLowerCase();
      const slug = `${base}-${randomToken(3).toLowerCase().replace(/[^a-z0-9]/g, "")}`.slice(0, 96);
      const [a] = await db.insert(schema.artworks).values({ ...f, inventoryCode: code, slug }).returning();
      await audit({ actorId: u.userId, action: "artwork.create", entityType: "artwork", entityId: a.id, diff: { code } });
      return a.id;
    });
  } catch (e) {
    return err(e);
  }
  redirect(`/cms/acervo/${id}?ok=Obra cadastrada como rascunho`);
}

export async function updateArtworkAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const f = fieldsFrom(fd);
      const slug = str(fd, "slug", 96);
      if (!SLUG_RE.test(slug)) throw new Error("Slug inválido.");
      const approveTitle = bool(fd, "approveCuratorialTitle");
      const [before] = await db.select().from(schema.artworks).where(eq(schema.artworks.id, id));
      await db
        .update(schema.artworks)
        .set({ ...f, slug, curatorialTitleApprovedAt: f.curatorialTitle ? (approveTitle ? (before.curatorialTitleApprovedAt ?? new Date()) : null) : null, updatedAt: new Date() })
        .where(eq(schema.artworks.id, id));
      if (before.slug !== slug) await rememberOldSlug(id, before.slug, slug);
      await audit({ actorId: u.userId, action: "artwork.update", entityType: "artwork", entityId: id, diff: f });
      if (before.isPublic) await syncSearch(id);
    });
    invalidate("art");
    return { message: "Ficha salva." };
  } catch (e) {
    return err(e);
  }
}

/** O endereço antigo passa a redirecionar para o novo; o novo slug deixa de ser um apelido. */
async function rememberOldSlug(id: string, oldSlug: string, newSlug: string) {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.slugRedirects)
      .values({ entityType: "artwork", oldSlug, entityId: id })
      .onConflictDoUpdate({ target: [schema.slugRedirects.entityType, schema.slugRedirects.oldSlug], set: { entityId: id, createdAt: new Date() } });
    await tx.delete(schema.slugRedirects).where(and(eq(schema.slugRedirects.entityType, "artwork"), eq(schema.slugRedirects.oldSlug, newSlug)));
  });
}

async function syncSearch(id: string) {
  const [a] = await db.select().from(schema.artworks).where(eq(schema.artworks.id, id));
  await db.transaction(async (tx) => {
    if (a.isPublic) {
      await upsertSearchDocument(tx, { entityType: "artwork", entityId: a.id, url: `/galeria/obras/${a.slug}`, title: displayTitle(a), summary: a.narrativeShort, vertical: "design-ilustracao", body: [a.inventoryCode, a.medium, a.narrativeLong].filter(Boolean).join(" ") });
    } else {
      await removeSearchDocument(tx, "artwork", a.id);
    }
  });
}

export async function statusAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const status = str(fd, "status") as "draft" | "cataloged" | "reviewed" | "published" | "archived";
      const rights = str(fd, "rightsStatus") as "pending" | "cleared" | "restricted";
      const isPublic = bool(fd, "isPublic");
      const featured = bool(fd, "featured");
      const featuredPosition = Math.max(0, Math.min(999, Number(str(fd, "featuredPosition") || 0) || 0));
      const showcase = bool(fd, "showcase");
      if (showcase) {
        const [sku] = await db.select({ id: schema.skus.id }).from(schema.skus).where(eq(schema.skus.artworkId, id)).limit(1);
        if (sku) throw new Error("Obra com oferta cadastrada não pode ir para o totem: remova a oferta antes.");
      }
      if ((isPublic || status === "published" || featured) && !can(u.roles, "art:publish")) throw new Error("Publicar ou destacar obras exige papel PUBLISHER ou OWNER.");
      await db.update(schema.artworks).set({ status, rightsStatus: rights, isPublic, featured, featuredPosition, showcase, updatedAt: new Date() }).where(eq(schema.artworks.id, id));
      await audit({ actorId: u.userId, action: "artwork.status", entityType: "artwork", entityId: id, diff: { status, rights, isPublic, featured, featuredPosition, showcase } });
      await syncSearch(id);
    });
    invalidate("art");
    return { message: "Status atualizado." };
  } catch (e) {
    return err(e);
  }
}

export async function factAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const field = str(fd, "field", 60);
      if (!field) throw new Error("Campo obrigatório.");
      const values = { artworkId: id, field, value: optStr(fd, "value", 500), source: optStr(fd, "source", 300), evidenceStatus: str(fd, "evidenceStatus") as never };
      await db.insert(schema.artworkFacts).values(values).onConflictDoUpdate({ target: [schema.artworkFacts.artworkId, schema.artworkFacts.field], set: { value: values.value, source: values.source, evidenceStatus: values.evidenceStatus } });
      await audit({ actorId: u.userId, action: "artwork.fact", entityType: "artwork", entityId: id, diff: values });
    });
    return { message: "Evidência registrada." };
  } catch (e) {
    return err(e);
  }
}

export async function mediaAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const assetId = str(fd, "assetId", 36);
      await db.insert(schema.artworkMedia).values({ artworkId: id, assetId, role: str(fd, "role") || "front", position: optInt(fd, "position") ?? 0, caption: optStr(fd, "caption", 200), alt: optStr(fd, "alt", 300) }).onConflictDoNothing();
      await audit({ actorId: u.userId, action: "artwork.media_add", entityType: "artwork", entityId: id, diff: { assetId } });
    });
    invalidate("art");
    return { message: "Imagem vinculada." };
  } catch (e) {
    return err(e);
  }
}

export async function removeMediaAction(id: string, mediaId: string): Promise<void> {
  await guarded("art:write", async (u) => {
    await db.delete(schema.artworkMedia).where(and(eq(schema.artworkMedia.id, mediaId), eq(schema.artworkMedia.artworkId, id)));
    await audit({ actorId: u.userId, action: "artwork.media_remove", entityType: "artwork", entityId: id, diff: { mediaId } });
  });
  invalidate("art");
  redirect(`/cms/acervo/${id}?ok=Imagem desvinculada`);
}

export async function hotspotAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const n = (k: string) => {
        const v = Number(str(fd, k, 10));
        if (!Number.isFinite(v)) throw new Error("Coordenada inválida");
        return String(v);
      };
      await db.insert(schema.artworkHotspots).values({ artworkId: id, x: n("x"), y: n("y"), w: n("w"), h: n("h"), caption: str(fd, "caption", 200) });
      await audit({ actorId: u.userId, action: "artwork.hotspot_add", entityType: "artwork", entityId: id });
    });
    invalidate("art");
    return { message: "Detalhe cadastrado." };
  } catch (e) {
    return err(e);
  }
}

export async function collectionLinkAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const collectionId = str(fd, "collectionId", 36);
      const values = { collectionId, artworkId: id, position: optInt(fd, "position") ?? 0, nucleus: optStr(fd, "nucleus", 120) };
      await db.insert(schema.collectionArtworks).values(values).onConflictDoUpdate({ target: [schema.collectionArtworks.collectionId, schema.collectionArtworks.artworkId], set: { position: values.position, nucleus: values.nucleus } });
      await audit({ actorId: u.userId, action: "artwork.collection_link", entityType: "artwork", entityId: id, diff: values });
    });
    invalidate("art");
    return { message: "Coleção vinculada." };
  } catch (e) {
    return err(e);
  }
}

/* -------------------------------------------------- comércio (COMMERCE/OWNER) */
export async function createSkuAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("commerce:price", async (u) => {
      const [a] = await db.select().from(schema.artworks).where(eq(schema.artworks.id, id));
      if (a.showcase) throw new Error("Esta obra está marcada como só apreciação (totem) e não pode ser vendida.");
      await db.transaction(async (tx) => {
        const [sku] = await tx
          .insert(schema.skus)
          .values({ code: `${a.inventoryCode}-ORIG`, kind: "original", artworkId: id, title: `${displayTitle(a)} — original`, active: true, inquiryOnly: true, saleApproved: false })
          .returning();
        // Original 1/1: exatamente uma unidade (garantido por índice único parcial).
        await tx.insert(schema.inventoryUnits).values({ skuId: sku.id, artworkId: id });
        await audit({ actorId: u.userId, action: "sku.create", entityType: "sku", entityId: sku.id, diff: { artworkId: id } }, tx);
      });
    });
    invalidate("art");
    return { message: "Oferta criada como 'sob consulta'. Defina preço e aprove a venda para habilitar compra." };
  } catch (e) {
    return err(e);
  }
}

export async function priceAction(skuId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("commerce:price", async (u) => {
      const reais = str(fd, "priceBRL", 20).replace(/\./g, "").replace(",", ".");
      const minor = Math.round(Number(reais) * 100);
      if (!Number.isSafeInteger(minor) || minor <= 0) throw new Error("Preço inválido.");
      if (!bool(fd, "confirm")) throw new Error("Confirme a alteração de preço.");
      await db.transaction(async (tx) => {
        // Histórico preservado: desativa o preço vigente e cria um novo.
        await tx.update(schema.skuPrices).set({ active: false, validTo: new Date() }).where(and(eq(schema.skuPrices.skuId, skuId), eq(schema.skuPrices.active, true)));
        await tx.insert(schema.skuPrices).values({ skuId, currency: "BRL", amountMinor: minor, createdBy: u.userId });
        await audit({ actorId: u.userId, action: "sku.price", entityType: "sku", entityId: skuId, diff: { amountMinor: minor } }, tx);
      });
    });
    invalidate("art");
    return { message: "Preço atualizado." };
  } catch (e) {
    return err(e);
  }
}

export async function saleFlagsAction(skuId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("commerce:price", async (u) => {
      const saleApproved = bool(fd, "saleApproved");
      const inquiryOnly = bool(fd, "inquiryOnly");
      const active = bool(fd, "active");
      if (saleApproved && !u.roles.includes("OWNER")) throw new Error("Só o proprietário (OWNER) pode autorizar a venda.");
      if (saleApproved && !bool(fd, "confirmChecklist")) throw new Error("Confirme que preço, medidas, condição e direitos foram validados.");
      await db.update(schema.skus).set({ saleApproved, inquiryOnly, active, updatedAt: new Date() }).where(eq(schema.skus.id, skuId));
      await audit({ actorId: u.userId, action: "sku.flags", entityType: "sku", entityId: skuId, diff: { saleApproved, inquiryOnly, active } });
    });
    invalidate("art");
    return { message: "Oferta atualizada." };
  } catch (e) {
    return err(e);
  }
}

export async function certificateAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("commerce:certify", async (u) => {
      if (!bool(fd, "authorSigned")) throw new Error("O certificado só é registrado após aprovação e assinatura do autor.");
      const [a] = await db.select().from(schema.artworks).where(eq(schema.artworks.id, id));
      const [unit] = await db.select().from(schema.inventoryUnits).where(eq(schema.inventoryUnits.artworkId, id));
      const code = `COA-${a.inventoryCode}-${randomToken(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5)}`;
      await db.transaction(async (tx) => {
        const prev = unit ? await tx.select().from(schema.certificates).where(and(eq(schema.certificates.unitId, unit.id), eq(schema.certificates.status, "valid"))).for("update") : [];
        const version = prev.length ? prev[0].version + 1 : 1;
        const [cert] = await tx
          .insert(schema.certificates)
          .values({
            code,
            artworkId: id,
            unitId: unit?.id ?? null,
            version,
            issuedBy: u.userId,
            publicMetadata: { Obra: displayTitle(a), Artista: a.artist, Data: a.creationDate, Técnica: a.medium, Suporte: [a.support, a.grammage].filter(Boolean).join(", ") || null, Dimensões: a.widthMm && a.heightMm ? `${a.widthMm} × ${a.heightMm} mm` : null, Tiragem: "Original único (1/1)", Inventário: a.inventoryCode },
          })
          .returning();
        if (prev[0]) await tx.update(schema.certificates).set({ status: "replaced", replacedBy: cert.id }).where(eq(schema.certificates.id, prev[0].id));
        await audit({ actorId: u.userId, action: "certificate.issue", entityType: "artwork", entityId: id, diff: { code, version } }, tx);
      });
    });
    return { message: "Certificado registrado. Verificação pública em /galeria/certificados/[código]." };
  } catch (e) {
    return err(e);
  }
}
