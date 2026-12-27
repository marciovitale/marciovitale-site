import Link from "next/link";
import { MAGAZINE, type Edition } from "@/modules/revista/types";
import type { BodyPage, Sheet } from "./paginate";

type Common = { edition: Edition; dateLabel: string; sheet: Sheet };

const box = (s: Sheet, extra = "") => ({ className: `mag ${s.columns === 1 ? "mag-phone" : ""} overflow-hidden ${extra}`, style: { width: s.w, height: s.h }, lang: "pt-BR" });

/** Tamanho do título conforme o comprimento, para caber sem cortar palavras do autor. */
const fit = (text: string, big: number) => (big * (text.length <= 18 ? 1 : text.length <= 40 ? 0.78 : text.length <= 75 ? 0.6 : 0.46));

/** O nome da revista com o "[IA]" em destaque. */
export function Masthead({ size }: { size: number | string }) {
  const m = MAGAZINE.match(/^(\[[^\]]+\])(.*)$/);
  return (
    <span className="block whitespace-nowrap font-sans font-extrabold" style={{ fontSize: size, lineHeight: 0.9, letterSpacing: "-0.045em" }}>
      {m ? <><span className="text-accent">{m[1]}</span>{m[2]}</> : MAGAZINE}
    </span>
  );
}

/** O alto da capa: o nome da revista, ou o do autor quando é um artigo avulso. */
function CoverHead({ edition: e, dateLabel, u }: { edition: Edition; dateLabel: string; u: (part: number) => string }) {
  const article = e.kind === "artigo";
  return (
    <div>
      {article
        ? <p className="border-t-4 border-accent font-sans font-bold" style={{ paddingTop: u(0.025), fontSize: u(0.06), lineHeight: 1, letterSpacing: "-0.02em" }}>Marcio Vitale</p>
        : <Masthead size={u(0.177)} />}
      <p className="flex justify-between font-sans" style={{ marginTop: u(0.02), fontSize: u(0.026) }}><span>{article ? "Artigo" : "Marcio Vitale"}</span><span>{dateLabel}</span></p>
    </div>
  );
}

/** Com `fluid`, a capa acompanha a largura do contêiner (miniaturas); no livro, usa o tamanho lógico. */
export function CoverSheet({ edition: e, dateLabel, sheet: s, fluid = false }: Common & { fluid?: boolean }) {
  const u = (part: number) => (fluid ? `${part * 100}cqw` : `${part * s.w}px`);
  const plainArticle = e.kind === "artigo" && !e.cover;
  const frame = box(s, plainArticle ? "bg-[#ece7da] text-navy" : "bg-navy text-white");
  return (
    <div {...frame} style={fluid ? { width: "100%", height: "100%" } : frame.style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {e.cover && <img src={e.cover.url} alt={e.cover.alt} draggable={false} className="absolute inset-0 h-full w-full object-cover" />}
      {e.cover && <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, rgba(28,27,48,.82) 0%, rgba(28,27,48,.25) 30%, rgba(28,27,48,0) 45%, rgba(28,27,48,.88) 82%, rgba(28,27,48,.96) 100%)" }} />}
      {/* Sem imagem, um sinal gráfico ocupa a capa: a interrogação do nome da revista, ou aspas no artigo. */}
      {!e.cover && <span aria-hidden className={`absolute select-none font-serif font-semibold ${plainArticle ? "text-accent/45" : "text-white/[0.07]"}`} style={{ right: u(plainArticle ? 0.04 : -0.04), top: u(plainArticle ? 0.2 : 0.16), fontSize: u(plainArticle ? 0.95 : 1.15), lineHeight: 0.8 }}>{plainArticle ? "”" : "?"}</span>}
      <div className="absolute inset-0 flex flex-col justify-between" style={{ padding: u(0.057) }}>
        <CoverHead edition={e} dateLabel={dateLabel} u={u} />
        <div>
          <p className="font-serif font-semibold" style={{ fontSize: u(fit(e.title, 0.155)), lineHeight: 1, letterSpacing: "-0.02em" }}>{e.title}</p>
          {e.dek && <p className="font-serif" style={{ marginTop: u(0.025), maxWidth: "88%", fontSize: u(0.036), lineHeight: 1.3 }}>{e.dek}</p>}
        </div>
      </div>
    </div>
  );
}

export function IndexSheet({ edition: e, dateLabel, sheet: s, index }: Common & { index: { title: string; page: number }[] }) {
  const dense = index.length > (s.columns === 1 ? 7 : 11);
  return (
    <div {...box(s, "flex flex-col bg-[#fbfaf6]")}>
      <div className="flex min-h-0 flex-1 flex-col" style={{ padding: `${s.top * 0.8}px ${s.mx}px ${s.bottom * 0.7}px` }}>
        <p className="font-serif text-navy" style={{ fontSize: s.w * 0.075, lineHeight: 1 }}>{e.kind === "artigo" ? "Neste artigo" : "Nesta edição"}</p>
        <ol className="min-h-0 flex-1 overflow-hidden" style={{ marginTop: s.w * 0.045 }}>
          {index.map((it, i) => (
            <li key={i} className="border-t border-navy/20">
              {/* `page` é o índice da página no livro (a capa é 0). */}
              <button type="button" data-goto={it.page} className="flex w-full items-baseline text-left text-ink hover:text-navy hover:underline" style={{ gap: s.w * 0.03, padding: `${dense ? 5 : 8}px 0`, fontSize: dense ? 14 : 16, lineHeight: 1.2 }}>
                <span className="shrink-0 font-sans font-bold tabular-nums text-navy" style={{ width: "1.8em" }}>{it.page + 1}</span>
                <span className="min-w-0">{it.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="font-sans text-muted" style={{ fontSize: s.w * 0.02, lineHeight: 1.5 }}>
          Texto de Marcio Vitale{dateLabel && `, ${dateLabel}`}.{e.source && <> Publicado originalmente em <a href={e.source.url} target="_blank" rel="noopener noreferrer" className="text-navy underline">{e.source.label}</a>.</>}
        </p>
      </div>
    </div>
  );
}

export function OpeningSheet({ edition: e, sheet: s }: Common) {
  return (
    <div {...box(s, "flex flex-col bg-[#fbfaf6]")}>
      {/* Aqui a imagem aparece inteira; na capa ela é recortada no formato da página. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {e.cover && <img src={e.cover.url} alt={e.cover.alt} draggable={false} className="w-full shrink-0 bg-navy object-contain" style={{ maxHeight: s.h * 0.56 }} />}
      <div className={`flex min-h-0 flex-1 flex-col ${e.cover ? "" : "justify-center"}`} style={{ padding: `${s.mx * 0.8}px ${s.mx}px` }}>
        <p className="font-serif font-semibold text-navy" style={{ fontSize: fit(e.title, s.w * 0.125), lineHeight: 1.02, letterSpacing: "-0.02em" }}>{e.title}</p>
        {e.dek && <p className="font-serif text-ink/80" style={{ marginTop: s.w * 0.025, fontSize: s.w * 0.036, lineHeight: 1.35 }}>{e.dek}</p>}
        <p className="font-sans text-muted" style={{ marginTop: s.w * 0.035, fontSize: s.w * 0.024 }}>Por Marcio Vitale</p>
      </div>
    </div>
  );
}

export function BodySheet({ edition: e, sheet: s, page, number }: Common & { page: BodyPage; number: number }) {
  const left = number % 2 === 1; // na página dupla, as ímpares ficam à esquerda
  const width = s.w - 2 * s.mx;
  const row = `absolute flex justify-between font-sans text-muted ${left ? "" : "flex-row-reverse"}`;
  return (
    <div {...box(s, "bg-[#fbfaf6]")}>
      <p className={row} style={{ left: s.mx, width, top: s.top * 0.42, fontSize: 10, lineHeight: 1.2 }}>
        <span className="font-bold text-navy">{e.kind === "artigo" ? "Marcio Vitale" : MAGAZINE}</span><span className="max-w-[70%] truncate">{e.title}</span>
      </p>
      <div className="absolute" style={{ left: s.mx, top: s.top, width }}>
        {page.banner && <div className="mag-banner" dangerouslySetInnerHTML={{ __html: page.banner }} />}
        <div className={`mag-body overflow-hidden ${page.dropCap ? "mag-first" : ""}`} style={{ width, height: page.bodyH, columnCount: s.columns, columnGap: s.gap }} dangerouslySetInnerHTML={{ __html: page.html }} />
      </div>
      <p className={row} style={{ left: s.mx, width, bottom: s.bottom * 0.36, fontSize: 11, lineHeight: 1.2 }}>
        <span className="font-bold tabular-nums text-navy">{number}</span>
      </p>
    </div>
  );
}

export function QuoteSheet({ sheet: s, quote }: Common & { quote: string | null }) {
  return (
    <div {...box(s, "flex items-center bg-accent text-navy")}>
      {quote && <p className="font-serif font-semibold" style={{ padding: s.mx, fontSize: s.w * (quote.length > 110 ? 0.066 : 0.082), lineHeight: 1.12, letterSpacing: "-0.015em" }}>{quote}</p>}
    </div>
  );
}

export function BackCover({ edition: e, sheet: s }: Common) {
  return (
    <div {...box(s, "flex flex-col justify-between bg-navy text-white")}>
      <div style={{ padding: `${s.mx}px ${s.mx}px 0` }}>{e.kind === "edicao" && <Masthead size={s.w * 0.1} />}</div>
      <div className="font-sans" style={{ padding: s.mx, fontSize: s.w * 0.03, lineHeight: 1.5 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mv-logo-wireframe-white.svg" alt="Marcio Vitale" draggable={false} style={{ height: s.w * 0.2, marginBottom: s.w * 0.06 }} />
        {e.source && <p><a href={e.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Ler e comentar em {e.source.label} ↗</a></p>}
        <p><Link href="/revista" className="underline underline-offset-4">{e.kind === "artigo" ? "Edições e artigos" : "Todas as edições"}</Link></p>
      </div>
    </div>
  );
}
