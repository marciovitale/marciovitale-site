/**
 * Texto do mural: o que o autor cola aparece como ele escreveu. Quebras de linha, linhas em branco e recuos
 * são mantidos; só **negrito**, *itálico* e marcações em linha própria ("[Refrão]") têm tratamento especial.
 */
export type MuralLine = { kind: "verse" | "mark"; text: string };
export type Stanza = MuralLine[];

const MARK_RE = /^\s*\[([^\]]+)\]\s*$/;

export function stanzas(body: string): Stanza[] {
  return (body ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .split(/\n[ ]*(?:\n[ ]*)+/)
    .map((block) =>
      block
        .split("\n")
        .map((l) => l.trimEnd())
        .filter(Boolean)
        .map((l): MuralLine => {
          const m = MARK_RE.exec(l);
          return m ? { kind: "mark", text: m[1].trim() } : { kind: "verse", text: l };
        }),
    )
    .filter((s) => s.length > 0);
}

export type Span = { text: string; style: "plain" | "strong" | "em" };

/** Negrito e itálico de um verso; o resto (inclusive HTML) é texto literal. */
export function spans(line: string): Span[] {
  const out: Span[] = [];
  let last = 0;
  for (const m of line.matchAll(/\*\*([^*]+)\*\*|\*([^*\s](?:[^*]*[^*\s])?)\*/g)) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), style: "plain" });
    out.push(m[1] ? { text: m[1], style: "strong" } : { text: m[2], style: "em" });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), style: "plain" });
  return out;
}

const plain = (line: string) => spans(line).map((s) => s.text).join("");

/** Versos mostrados na folha do mural: o texto inteiro quando é curto; senão, o começo. */
export function excerpt(body: string, full = 12, cut = 7): { stanzas: string[][]; truncated: boolean } {
  const all = stanzas(body)
    .map((s) => s.filter((l) => l.kind === "verse").map((l) => plain(l.text)))
    .filter((s) => s.length > 0);
  const total = all.reduce((n, s) => n + s.length, 0);
  if (total <= full) return { stanzas: all, truncated: false };
  const out: string[][] = [];
  let left = cut;
  for (const s of all) {
    if (left <= 0) break;
    out.push(s.slice(0, left));
    left -= s.length;
  }
  return { stanzas: out, truncated: true };
}

/** Primeiro verso, usado como título de um texto sem título (como nos índices de poesia). */
export function firstVerse(body: string): string {
  return (excerpt(body).stanzas[0]?.[0] ?? "").trim().replace(/[,;:.]+$/, "").slice(0, 120);
}
