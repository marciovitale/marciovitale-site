"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlipbookViewer, type FlipPage } from "@/components/art/FlipbookViewer";
import type { Edition } from "@/modules/revista/types";
import { PHONE, WIDE, paginate, type BodyPage, type Sheet } from "./paginate";
import { BackCover, BodySheet, CoverSheet, IndexSheet, OpeningSheet, QuoteSheet } from "./sheets";
import "./revista.css";

/** Frase do próprio autor (uma citação em destaque no texto) para a página que completa o caderno. */
function shortQuote(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const all = [...doc.querySelectorAll("blockquote")].map((q) => q.textContent?.replace(/\s+/g, " ").trim() ?? "");
  return all.filter((q) => q.length >= 20 && q.length <= 170).sort((a, b) => b.length - a.length)[0] ?? null;
}

type Layout = { sheet: Sheet; body: BodyPage[]; quote: string | null };

/** Monta a edição como revista (capa, sumário, abertura, matéria em colunas, contracapa) e abre no flipbook do site. */
export function MagazineReader({ edition, dateLabel }: { edition: Edition; dateLabel: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    let run = 0;
    const build = async () => {
      const mine = ++run;
      const sheet = mq.matches ? WIDE : PHONE;
      const target = host.current;
      if (!target) return;
      const slot = document.createElement("div");
      target.append(slot);
      try {
        const body = await paginate(slot, edition.html, sheet);
        if (mine === run) setLayout({ sheet, body, quote: shortQuote(edition.html) });
      } finally {
        slot.remove();
      }
    };
    void build();
    const onChange = () => void build();
    mq.addEventListener("change", onChange);
    return () => {
      run++;
      mq.removeEventListener("change", onChange);
    };
  }, [edition]);

  const pages = useMemo<FlipPage[]>(() => {
    if (!layout) return [];
    const { sheet, body, quote } = layout;
    const common = { edition, dateLabel, sheet };
    // Texto curto, com menos de duas seções, dispensa o sumário.
    const hasIndex = body.reduce((n, p) => n + p.sections.length, 0) > 1;
    const FRONT = hasIndex ? 3 : 2; // capa, sumário (se houver) e abertura
    const index = body.flatMap((p, i) => p.sections.map((title) => ({ title, page: FRONT + i })));
    const out: FlipPage[] = [
      { url: null, alt: "Capa", node: <CoverSheet {...common} /> },
      ...(hasIndex ? [{ url: null, alt: "Sumário", node: <IndexSheet {...common} index={index} /> }] : []),
      { url: null, alt: "Abertura", node: <OpeningSheet {...common} /> },
      ...body.map((p, i) => ({ url: null, alt: p.sections[0] ?? "Continuação", node: <BodySheet {...common} page={p} number={FRONT + i + 1} /> })),
    ];
    // Na página dupla a contracapa fica sempre à direita.
    if (sheet.columns === 2 && out.length % 2 === 0) out.push({ url: null, alt: quote ? "Frase" : "Página em branco", node: <QuoteSheet {...common} quote={quote} /> });
    out.push({ url: null, alt: "Contracapa", node: <BackCover {...common} /> });
    return out;
  }, [layout, edition, dateLabel]);

  return (
    <>
      <div ref={host} aria-hidden lang="pt-BR" className="pointer-events-none invisible fixed -left-[9999px] top-0" />
      {pages.length > 0 ? (
        <FlipbookViewer pages={pages} title={edition.title} kind={edition.kind === "artigo" ? "Artigo" : "Revista"} pageSize={layout!.sheet} />
      ) : (
        <div role="status" className="flex aspect-[4/5] max-h-[80vh] w-full items-center justify-center rounded-sm bg-dark-canvas text-dark-ink md:aspect-[8/5]">Montando a revista…</div>
      )}
    </>
  );
}
