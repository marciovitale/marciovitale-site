"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { guarded, invalidate, optStr, str, type ActionState } from "@/lib/cms/actions";
import { createContent, restoreVersion, saveDraft, transition } from "@/modules/content/service";
import { can } from "@/lib/auth/rbac";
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
    if (!cover.startsWith("https://i.scdn.co/")) throw new Error("Capa: use o endereço da imagem do Spotify (https://i.scdn.co/…)");
    meta.coverUrl = cover;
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
