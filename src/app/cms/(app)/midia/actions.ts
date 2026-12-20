"use server";
import { eq } from "drizzle-orm";
import { imageSize } from "image-size";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { bool, guarded, invalidate, optStr, str, type ActionState } from "@/lib/cms/actions";
import { sha256 } from "@/lib/crypto";
import { putPublicFile, sniffMime } from "@/lib/storage";

const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

/**
 * Upload de derivada pública de exibição (≤ 4 MB nesta rota). Entra NÃO aprovada e com
 * direitos pendentes: só aparece no site depois da revisão explícita.
 */
export async function uploadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const file = fd.get("file");
      if (!(file instanceof File) || file.size === 0) throw new Error("Selecione um arquivo.");
      if (file.size > MAX_BYTES) throw new Error("Arquivo acima de 4 MB. Gere uma derivada de exibição menor; o original fica no arquivo privado.");
      const buf = Buffer.from(await file.arrayBuffer());
      const mime = sniffMime(buf);
      if (!mime || !ALLOWED.has(mime)) throw new Error("Formato não permitido. Use JPEG, PNG, WebP ou AVIF.");
      let dims: { width?: number; height?: number } = {};
      try {
        dims = imageSize(buf);
      } catch {
        throw new Error("Imagem inválida ou corrompida.");
      }
      if ((dims.width ?? 0) * (dims.height ?? 0) > 80_000_000) throw new Error("Resolução excessiva para derivada de exibição.");
      const checksum = sha256(buf);
      const ext = mime.split("/")[1].replace("jpeg", "jpg");
      const { url, storageKey } = await putPublicFile(`art/${checksum.slice(0, 2)}/${checksum}.${ext}`, buf, mime);
      const [asset] = await db
        .insert(schema.assets)
        .values({ storageKey, url, visibility: "public", checksumSha256: checksum, originalFilename: file.name.slice(0, 200), mime, width: dims.width ?? null, height: dims.height ?? null, bytes: buf.length, alt: optStr(fd, "alt", 300), credit: optStr(fd, "credit", 200), source: "cms_upload" })
        .returning();
      await audit({ actorId: u.userId, action: "asset.upload", entityType: "asset", entityId: asset.id, diff: { checksum, bytes: buf.length } });
    });
    return { message: "Arquivo enviado. Revise texto alternativo, direitos e aprove para uso público." };
  } catch (e) {
    const m = e instanceof Error ? e.message : "Erro";
    return { error: /storage_key|EEXIST|already exists/.test(m) ? "Este arquivo já está na biblioteca." : m };
  }
}

export async function reviewAssetAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      const values = { alt: optStr(fd, "alt", 300), credit: optStr(fd, "credit", 200), rightsStatus: str(fd, "rightsStatus") as "pending" | "cleared" | "restricted", approved: bool(fd, "approved") };
      if (values.approved && !values.alt) throw new Error("Texto alternativo é obrigatório para aprovar.");
      await db.update(schema.assets).set(values).where(eq(schema.assets.id, id));
      await audit({ actorId: u.userId, action: "asset.review", entityType: "asset", entityId: id, diff: values });
    });
    invalidate("art", "events");
    return { message: "Salvo." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
