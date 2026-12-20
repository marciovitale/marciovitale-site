import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { findNarration } from "./service";

/** URL pública do áudio narrado, se já existir. Cacheado; o CMS invalida a tag "narration" ao gerar. */
export async function getNarrationUrl(text: string): Promise<{ url: string; voice: string | null } | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("narration");
  const a = await findNarration(text.trim());
  return a?.url ? { url: a.url, voice: a.credit } : null;
}
