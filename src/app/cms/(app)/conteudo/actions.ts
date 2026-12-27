"use server";
import { redirect } from "next/navigation";
import { guarded, invalidate, optStr, str, type ActionState } from "@/lib/cms/actions";
import { narrateAll, narrateContent } from "@/modules/narration/service";
import { createContent, publishNow, restoreVersion, saveDraft, transition } from "@/modules/content/service";
import { can } from "@/lib/auth/rbac";
import { SLUG_RE } from "@/lib/slug";
import { draftFrom, narrateAfterPublish } from "./draft";
import type { ContentStatus } from "@/modules/content/workflow";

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
    const publish = str(fd, "intent") === "publish";
    const v = await guarded(publish ? "content:publish" : "content:write", async (u) => {
      const saved = await saveDraft(id, draftFrom(fd), u.userId);
      if (publish) await publishNow(id, u.userId);
      return saved;
    });
    if (publish) {
      narrateAfterPublish(id);
      invalidate("content");
      return { message: `Versão ${v.versionNo} publicada. Já está no site.` };
    }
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
      if (to === "published") narrateAfterPublish(id);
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
    return { error: `Narração não gerada: ${r.reason}. O botão “Ouvir” aparece no site quando ela ficar pronta.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function narrateAllAction(_: ActionState): Promise<ActionState> {
  try {
    const out = await guarded("content:publish", () => narrateAll({ maxItems: 40, maxMs: 60_000 }));
    invalidate("narration", "art");
    const made = `${out.made.length} narração(ões) gerada(s)`;
    if (out.stopped) return { error: `${made}. Faltam ${out.pending}: ${out.stopped}.` };
    return { message: out.pending ? `${made}. Faltam ${out.pending}; clique de novo ou aguarde a rotina diária.` : out.made.length ? `${made}.` : "Todos os textos publicados já têm narração." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
