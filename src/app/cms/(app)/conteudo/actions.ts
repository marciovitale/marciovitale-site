"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { after } from "next/server";
import { bool, guarded, invalidate, optStr, str, type ActionState } from "@/lib/cms/actions";
import { VERTICALS } from "@/modules/content/verticals";
import { narrateAllPublished, narrateContent } from "@/modules/narration/service";
import { createContent, restoreVersion, saveDraft, transition } from "@/modules/content/service";
import { can } from "@/lib/auth/rbac";
import { isBookCoverUrl } from "@/modules/content/books";
import { SLUG_RE } from "@/lib/slug";
import type { ContentStatus } from "@/modules/content/workflow";

function draftFrom(fd: FormData) {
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
  return {
    title: z.string().min(1, "Título obrigatório").max(200).parse(str(fd, "title", 200)),
    summary: optStr(fd, "summary", 600),
    bodyMd: str(fd, "bodyMd", 200_000),
    seoTitle: optStr(fd, "seoTitle", 120),
    seoDescription: optStr(fd, "seoDescription", 300),
    tags: str(fd, "tags", 500).split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 20),
    meta,
  };
}

export async function createAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string;
  try {
    id = await guarded("content:write", async (u) => {
      const slug = str(fd, "slug", 96);
      if (!SLUG_RE.test(slug)) throw new Error("Slug inválido: use letras minúsculas, números e hífens.");
      const c = await createContent({ type: str(fd, "type") as never, vertical: str(fd, "vertical"), slug, ...draftFrom(fd) }, u.userId);
      return c.id;
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erro";
    return { error: /contents_type_locale_slug_uq|duplicate/.test(msg) ? "Já existe um conteúdo desse tipo com este slug." : msg };
  }
  redirect(`/cms/conteudo/${id}?ok=Rascunho criado`);
}

export async function saveAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const v = await guarded("content:write", (u) => saveDraft(id, draftFrom(fd), u.userId));
    return { message: `Versão ${v.versionNo} salva como rascunho. A versão publicada continua no ar até nova publicação.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

const PUBLISH_STEPS: ContentStatus[] = ["approved", "scheduled", "published", "archived"];

export async function transitionAction(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("content:write", async (u) => {
      const to = str(fd, "to") as ContentStatus;
      if (PUBLISH_STEPS.includes(to) && !can(u.roles, "content:publish")) throw new Error("Aprovação e publicação exigem papel PUBLISHER ou OWNER.");
      const scheduleRaw = optStr(fd, "scheduleAt");
      // datetime-local é interpretado no fuso de exibição (America/Sao_Paulo, UTC-3) e persistido em UTC.
      const scheduleAt = scheduleRaw ? new Date(`${scheduleRaw}:00-03:00`) : undefined;
      await transition(id, to, u.userId, { scheduleAt });
      // Ao publicar, gera a narração da versão no ar (sem travar o CMS; se falhar, o site usa a voz do navegador).
      if (to === "published") {
        after(async () => {
          const r = await narrateContent(id).catch((e) => ({ status: "failed" as const, reason: e instanceof Error ? e.message : "erro" }));
          if (r.status === "ready" && r.created) {
            try { invalidate("narration"); } catch { /* o cache expira sozinho em algumas horas */ }
          }
          if (r.status !== "ready") console.log(`narração ${id}: ${r.status} (${r.reason})`);
        });
      }
    });
    invalidate("content");
    return { message: "Status atualizado." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function restoreAction(id: string, versionId: string): Promise<void> {
  await guarded("content:write", (u) => restoreVersion(id, versionId, u.userId));
  redirect(`/cms/conteudo/${id}?ok=Versão restaurada como novo rascunho`);
}

export async function narrateAction(id: string, _: ActionState): Promise<ActionState> {
  try {
    const r = await guarded("content:publish", () => narrateContent(id));
    if (r.status === "ready") {
      invalidate("narration");
      return { message: r.created ? `Narração gerada (${r.voice}).` : "A narração desta versão já existe." };
    }
    return { error: `Narração não gerada: ${r.reason}. Enquanto isso, o site lê o texto com a voz do navegador.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function narrateAllAction(_: ActionState): Promise<ActionState> {
  try {
    const out = await guarded("content:publish", () => narrateAllPublished(10));
    invalidate("narration");
    const made = out.filter((o) => o.result.status === "ready" && o.result.created).length;
    const fail = out.find((o) => o.result.status !== "ready");
    return fail
      ? { error: `${made} narração(ões) gerada(s). Parou em ${fail.slug}: ${"reason" in fail.result ? fail.result.reason : ""}.` }
      : { message: made ? `${made} narração(ões) gerada(s).` : "Todos os textos publicados já têm narração." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
