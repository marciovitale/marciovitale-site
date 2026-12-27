import { isMuralType } from "@/modules/mural/kinds";
import { verticalByKey } from "./verticals";

export function publicPathFor(c: { type: string; vertical: string; slug: string }): string {
  if (c.type === "page") return `/${c.slug}`;
  if (isMuralType(c.type)) return `/mural/${c.slug}`;
  const v = verticalByKey(c.vertical);
  return `${v?.path ?? ""}/${c.slug}`;
}
