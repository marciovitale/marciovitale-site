import { verticalByKey } from "./verticals";

export function publicPathFor(c: { type: string; vertical: string; slug: string }): string {
  if (c.type === "page") return `/${c.slug}`;
  const v = verticalByKey(c.vertical);
  return `${v?.path ?? ""}/${c.slug}`;
}
