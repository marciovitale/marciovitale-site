import { describe, expect, it } from "vitest";
import { cleanIssueHtml, firstImage, withoutLeadImage } from "@/modules/revista/html";
import { mergeEditions } from "@/modules/revista/queries";
import { parseSubstackFeed } from "@/modules/revista/substack";
import type { Edition } from "@/modules/revista/types";

const IMG = "https://substackcdn.com/image/fetch/$s_!x!,f_auto/https%3A%2F%2Fexemplo%2Fcapa.png";
const BODY = `<div class="captioned-image-container"><figure><a class="image-link image2" href="${IMG}"><div><picture><source srcset="x"><img src="${IMG}" alt="Reunião"></picture><div class="image-link-expand"><button>ampliar</button></div></div></a></figure></div>
<h1>Pergunta de abertura</h1><p onclick="x()">Texto <strong>forte</strong>.</p><script>alert(1)</script>
<div><hr></div><h3>Seção depois do separador</h3><h3>Subtítulo</h3>
<div class="callout-block"><p>Destaque</p></div><p><a href="javascript:alert(1)">ruim</a> <a href="https://exemplo.com/?a=1&amp;b=2">bom</a></p>
<p class="button-wrapper"><a class="button" href="https://x">Assine</a></p>
<div class="subscription-widget-wrap-editor"><div class="subscription-widget"><p class="cta-caption">Para receber novas postagens</p><form><input></form></div></div><div><hr></div>`;
const feed = (item: string) => `<rss><channel><title>x</title><item>${item}</item></channel></rss>`;
const ITEM = `<title><![CDATA[Um &#225;udio]]></title><description><![CDATA[Resumo &amp; mais]]></description><link>https://autor.substack.com/p/um-audio</link><pubDate>Thu, 04 Jun 2026 00:27:07 GMT</pubDate><enclosure url="${IMG}" length="0" type="image/png"/><content:encoded><![CDATA[${BODY}]]></content:encoded>`;

describe("revista: limpeza do HTML", () => {
  const html = cleanIssueHtml(BODY);
  it("tira script, eventos, links perigosos e o que é da plataforma", () => {
    expect(html).not.toMatch(/script|onclick|javascript:|class=|<div|<button|ampliar|Assine|Para receber|<form/);
    expect(html).toContain('href="https://exemplo.com/?a=1&amp;b=2"');
  });
  it("regulariza a hierarquia e mantém destaques", () => {
    expect(html).toContain("<h2>Pergunta de abertura</h2>");
    expect(html).toContain("<h2>Seção depois do separador</h2>");
    expect(html).toContain("<h3>Subtítulo</h3>");
    expect(html).toContain("<aside><p>Destaque</p></aside>");
    expect(html).not.toMatch(/<hr/);
  });
  it("tira do corpo só a imagem que abre o texto", () => {
    expect(firstImage(html)).toEqual({ url: IMG, alt: "Reunião" });
    expect(withoutLeadImage(html)).toMatch(/^<h2>Pergunta/);
    const later = '<p>antes</p><p><img src="https://a/b.png" /></p>';
    expect(withoutLeadImage(later)).toBe(later);
  });
});

describe("revista: RSS do Substack", () => {
  it("lê título, resumo, data, capa e texto", () => {
    const [e] = parseSubstackFeed(feed(ITEM));
    expect(e).toMatchObject({ slug: "um-audio", title: "Um áudio", dek: "Resumo & mais", date: "2026-06-04T00:27:07.000Z", cover: { url: IMG, alt: "Reunião" }, source: { label: "Substack", url: "https://autor.substack.com/p/um-audio" } });
    expect(e.html).toMatch(/^<h2>Pergunta/);
  });
  it("ignora item sem texto ou com endereço estranho", () => {
    expect(parseSubstackFeed(feed(ITEM.replace("/p/um-audio", "/p/../cms")))).toEqual([]);
    expect(parseSubstackFeed(feed(ITEM.replace(/<content:encoded>[\s\S]*/, "")))).toEqual([]);
    expect(parseSubstackFeed("<html>erro</html>")).toEqual([]);
  });
});

describe("revista: edições", () => {
  const ed = (slug: string, date: string, url?: string): Edition => ({ kind: "edicao", slug, title: slug, dek: null, date, cover: null, html: "", source: url ? { label: "x", url } : null });
  it("junta as fontes, da mais nova para a mais antiga, sem repetir o mesmo texto", () => {
    const out = mergeEditions([ed("linkedin", "2026-08-01"), ed("versao-do-cms", "2026-05-01", "https://s/p/a")], [ed("a", "2026-06-01", "https://s/p/a"), ed("b", "2026-09-01", "https://s/p/b")]);
    expect(out.map((e) => e.slug)).toEqual(["b", "linkedin", "versao-do-cms"]);
  });
});
