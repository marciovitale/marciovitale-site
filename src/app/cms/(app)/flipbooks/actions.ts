"use server";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import type { SessionUser } from "@/lib/auth/session";
import { bool, guarded, invalidate, str, type ActionState } from "@/lib/cms/actions";
import { createFlipbook, deleteFlipbook, hasPendingChanges, publishFlipbook, saveFlipbookDraft, unpublishFlipbook } from "@/modules/art/flipbooks";
import type { FlipbookInput } from "@/modules/art/flipbook-pages";

export type EditorResult = { ok: true; released: boolean; pending: boolean; message: string } | { ok: false; error: string };

function message(e: unknown): string {
  if (e instanceof ZodError) return e.issues[0]?.message ?? "Dados inválidos.";
  return e instanceof Error ? e.message : "Erro";
}

function assertCanRelease(u: SessionUser) {
  if (!can(u.roles, "art:publish")) throw new Error("Liberar ou retirar do site exige papel PUBLISHER ou OWNER.");
}

export async function createFlipbookAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  try {
    id = await guarded("art:write", async (u) => {
      const f = await createFlipbook({ collectionId: str(fd, "collectionId", 36), title: str(fd, "title", 200), withArtworks: bool(fd, "withArtworks") });
      await audit({ actorId: u.userId, action: "flipbook.create", entityType: "flipbook", entityId: f.id });
      return f.id;
    });
  } catch (e) {
    return { error: message(e) };
  }
  redirect(`/cms/flipbooks/${id}?ok=Flipbook criado. Ele só aparece no site quando você liberar.`);
}

/** Salva a montagem e, se pedido, libera exatamente o que foi salvo. */
export async function saveFlipbookAction(id: string, input: FlipbookInput, release: boolean): Promise<EditorResult> {
  try {
    const f = await guarded("art:write", async (u) => {
      if (release) assertCanRelease(u);
      const saved = await saveFlipbookDraft(id, input);
      await audit({ actorId: u.userId, action: "flipbook.save", entityType: "flipbook", entityId: id, diff: { pages: saved.draftPages.length } });
      if (!release) return saved;
      const published = await publishFlipbook(id);
      await audit({ actorId: u.userId, action: "flipbook.publish", entityType: "flipbook", entityId: id, diff: { pages: saved.draftPages.length } });
      return published;
    });
    if (release) invalidate("art");
    return { ok: true, released: f.published !== null, pending: hasPendingChanges(f), message: release ? "Liberado no site." : "Montagem salva." };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function unpublishFlipbookAction(id: string): Promise<EditorResult> {
  try {
    await guarded("art:write", async (u) => {
      assertCanRelease(u);
      await unpublishFlipbook(id);
      await audit({ actorId: u.userId, action: "flipbook.unpublish", entityType: "flipbook", entityId: id });
    });
    invalidate("art");
    return { ok: true, released: false, pending: false, message: "Retirado do site. A montagem continua aqui." };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

export async function deleteFlipbookAction(id: string): Promise<ActionState> {
  try {
    await guarded("art:write", async (u) => {
      await deleteFlipbook(id);
      await audit({ actorId: u.userId, action: "flipbook.delete", entityType: "flipbook", entityId: id });
    });
  } catch (e) {
    return { error: message(e) };
  }
  redirect("/cms/flipbooks?ok=Flipbook excluído");
}
