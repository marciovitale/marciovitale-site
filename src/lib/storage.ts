import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { config } from "@/lib/config";

/**
 * Armazena derivadas PÚBLICAS de exibição. Originais em alta resolução não passam por aqui:
 * ficam em private-import/ (fora do Git) e/ou em store privado (ver ADR-0003).
 * Sem token do Blob, grava em public/uploads-dev — apenas fora de produção.
 */
export async function putPublicFile(key: string, data: Buffer, contentType: string): Promise<{ url: string; storageKey: string }> {
  const cfg = config();
  if (cfg.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(key, data, { access: "public", contentType, token: cfg.BLOB_READ_WRITE_TOKEN, addRandomSuffix: false, allowOverwrite: false });
    return { url: blob.url, storageKey: blob.pathname };
  }
  if (cfg.isProduction) throw new Error("BLOB_READ_WRITE_TOKEN ausente: upload indisponível em produção");
  const safe = key.replace(/[^a-zA-Z0-9._/-]/g, "_").replace(/\.\.+/g, ".");
  const dest = path.join(process.cwd(), "public", "uploads-dev", safe);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, data, { flag: "wx" });
  return { url: `/uploads-dev/${safe}`, storageKey: `dev/${safe}` };
}

const MAGIC: [string, number[]][] = [
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46]],
  ["image/avif", []],
  ["application/pdf", [0x25, 0x50, 0x44, 0x46]],
];

/** Confere magic bytes: o MIME declarado pelo navegador não é confiável. SVG não é aceito no upload público. */
export function sniffMime(buf: Buffer): string | null {
  for (const [mime, sig] of MAGIC) {
    if (sig.length && sig.every((b, i) => buf[i] === b)) {
      if (mime === "image/webp" && buf.subarray(8, 12).toString("ascii") !== "WEBP") continue;
      return mime;
    }
  }
  if (buf.subarray(4, 12).toString("ascii").startsWith("ftypavif")) return "image/avif";
  return null;
}
