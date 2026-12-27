"use server";
import { redirect } from "next/navigation";
import { guarded, invalidate, str, type ActionState } from "@/lib/cms/actions";
import { createContent, publishNow } from "@/modules/content/service";
import { freeMuralSlug } from "@/modules/mural/cms";
import { MURAL_KINDS } from "@/modules/mural/kinds";
import { firstVerse } from "@/modules/mural/text";
import { draftFrom, narrateAfterPublish } from "../conteudo/draft";

export async function createMuralAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const publish = str(fd, "intent") === "publish";
  let id: string;
  try {
    id = await guarded(publish ? "content:publish" : "content:write", async (u) => {
      const kind = MURAL_KINDS.find((k) => k.type === str(fd, "type"));
      if (!kind) throw new Error("Escolha se é canção, letra ou poesia.");
      const verse = firstVerse(str(fd, "bodyMd", 200_000));
      if (!verse) throw new Error("Escreva ou cole o texto.");
      if (!str(fd, "title", 200)) fd.set("title", verse);
      const draft = draftFrom(fd);
      const c = await createContent({ type: kind.type, vertical: kind.vertical, slug: await freeMuralSlug(draft.title), ...draft }, u.userId);
      if (publish) await publishNow(c.id, u.userId);
      return c.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
  if (publish) {
    narrateAfterPublish(id);
    invalidate("content");
  }
  redirect(`/cms/mural?ok=${encodeURIComponent(publish ? "Publicado no mural." : "Rascunho salvo.")}`);
}
