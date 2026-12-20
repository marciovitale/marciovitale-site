export type ContentStatus = "draft" | "in_review" | "approved" | "scheduled" | "published" | "archived";

const TRANSITIONS: Record<ContentStatus, ContentStatus[]> = {
  draft: ["in_review", "archived"],
  in_review: ["draft", "approved"],
  approved: ["draft", "scheduled", "published"],
  scheduled: ["draft", "published", "approved"],
  published: ["draft", "archived", "in_review"],
  archived: ["draft"],
};

export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export class InvalidTransitionError extends Error {
  constructor(from: string, to: string) {
    super(`transição inválida: ${from} → ${to}`);
  }
}
