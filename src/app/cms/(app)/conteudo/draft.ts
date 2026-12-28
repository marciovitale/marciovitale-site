import { isBookCoverUrl } from "@/modules/content/books";
import "server-only";
import { after } from "next/server";
import { z } from "zod";
import { bool, invalidate, optStr, str } from "@/lib/cms/actions";
import { SLUG_RE } from "@/lib/slug";
import { VERTICALS } from "@/modules/content/verticals";
import { narrateContent } from "@/modules/narration/service";

/** Texto como foi escrito: tira só linhas vazias das pontas e preserva o recuo do primeiro verso. */
const rawText = (fd: FormData, key: string, max: number) =>
  String(fd.get(key) ?? "").slice(0, max).replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*\n)+/, "").trimEnd();

/** Campos do formulário de conteúdo → versão de rascunho. */
export function draftFrom(fd: FormData) {
  const meta: Record<string, unknown> = {};
  const ext = optStr(fd, "externalUrl", 500);
  if (ext) {
    if (!ext.startsWith("https://")) throw new Error("Link externo deve começar com https://");
    meta.externalUrl = ext;
    meta.externalLabel = optStr(fd, "externalLabel", 80);
  }
  const cover = optStr(fd, "coverUrl", 500);
  if (cover) {
    if (!cover.startsWith("https://i.scdn.co/") && !isBookCoverUrl(cover)) throw new Error("Capa: use a imagem do Spotify (https://i.scdn.co/…) ou, para livros, uma imagem da Mídia do site (/media/… ou Vercel Blob).");
    meta.coverUrl = cover;
  }
  if (bool(fd, "showInFooter")) meta.showInFooter = true;
  const section = optStr(fd, "section", 40);
  if (section) {
    if (section !== "sobre" && !VERTICALS.some((v) => v.key === section)) throw new Error("Seção inválida.");
    meta.section = section;
  }
  // Campos dos textos do mural (letra, canção, poesia).
  const writtenAt = optStr(fd, "writtenAt", 60);
  if (writtenAt) meta.writtenAt = writtenAt;
  const credits = optStr(fd, "credits", 200);
  if (credits) meta.credits = credits;
  const album = optStr(fd, "album", 96);
  if (album) {
    if (!SLUG_RE.test(album)) throw new Error("Álbum inválido.");
    meta.album = album;
  }
  if (bool(fd, "pinned")) meta.pinned = true;
  // Artigo que também é edição da revista.
  if (bool(fd, "magazine")) {
    meta.magazine = true;
    if (str(fd, "magazineKind", 10) === "artigo") meta.magazineKind = "artigo";
    const coverId = optStr(fd, "magazineCoverId", 36);
    if (coverId) meta.magazineCoverId = z.uuid("Capa da revista inválida.").parse(coverId);
    const date = optStr(fd, "magazineDate", 10);
    if (date) meta.magazineDate = z.iso.date("Data da edição inválida.").parse(date);
  }
  return {
    title: z.string().min(1, "Título obrigatório").max(200).parse(str(fd, "title", 200)),
    summary: optStr(fd, "summary", 600),
    bodyMd: rawText(fd, "bodyMd", 200_000),
    seoTitle: optStr(fd, "seoTitle", 120),
    seoDescription: optStr(fd, "seoDescription", 300),
    tags: str(fd, "tags", 500).split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20),
    meta,
  };
}

/** Ao publicar, gera a narração da versão no ar (sem travar o CMS; se falhar, o cron diário tenta de novo). */
export function narrateAfterPublish(id: string) {
  after(async () => {
    const r = await narrateContent(id).catch((e) => ({ status: "failed" as const, reason: e instanceof Error ? e.message : "erro" }));
    if (r.status === "ready" && r.created) {
      try { invalidate("narration"); } catch { /* o cache expira sozinho em algumas horas */ }
    }
    if (r.status !== "ready") console.log(`narração ${id}: ${r.status} (${r.reason})`);
  });
}
