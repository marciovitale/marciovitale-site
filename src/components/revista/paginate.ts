/**
 * Diagramação da revista: distribui o HTML da edição em páginas de tamanho fixo, medindo no próprio navegador.
 * A página é desenhada sempre no tamanho lógico e só depois ampliada ou reduzida, então a quebra de linha
 * medida aqui é a mesma que aparece no livro.
 */
export type Sheet = { w: number; h: number; mx: number; top: number; bottom: number; columns: 1 | 2; gap: number };
export const WIDE: Sheet = { w: 560, h: 700, mx: 40, top: 60, bottom: 52, columns: 2, gap: 24 };
export const PHONE: Sheet = { w: 400, h: 500, mx: 30, top: 46, bottom: 42, columns: 1, gap: 24 };

export type BodyPage = { banner: string | null; html: string; bodyH: number; sections: string[]; dropCap: boolean };

/** A partir daqui a página conta como cheia e a próxima seção abre em página nova. */
const FULL_ENOUGH = { 1: 0.7, 2: 0.82 };
const MIN_WORDS = 8;
const REFS = /^(fontes|refer[eê]ncias)\b/i;

/** Blocos na ordem de leitura; listas viram um bloco por item, para poderem continuar na página seguinte. */
function toBlocks(root: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  let refs = false;
  for (const node of [...root.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.textContent?.trim()) continue;
      const p = document.createElement("p");
      p.textContent = node.textContent;
      out.push(p);
      continue;
    }
    if (!(node instanceof HTMLElement) || node.tagName === "HR") continue;
    if (node.tagName === "H2") refs = REFS.test(node.textContent?.trim() ?? "");
    if (node.tagName === "UL" || node.tagName === "OL") {
      [...node.children].forEach((li, i) => {
        const list = document.createElement(node.tagName) as HTMLUListElement | HTMLOListElement;
        if (list instanceof HTMLOListElement) list.start = i + 1;
        list.append(li);
        if (refs) list.classList.add("mag-refs");
        out.push(list);
      });
      continue;
    }
    if (refs && node.tagName !== "H2") node.classList.add("mag-refs");
    out.push(node);
  }
  return out;
}

/** Corta o bloco depois de `n` palavras, mantendo negrito, links etc. dos dois lados. */
function splitAt(block: HTMLElement, n: number): [HTMLElement, HTMLElement] {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let count = 0;
  for (let t = walker.nextNode() as Text | null; t; t = walker.nextNode() as Text | null) {
    for (const m of t.data.matchAll(/\S+\s*/g)) {
      if (++count < n) continue;
      const head = block.cloneNode(false) as HTMLElement;
      const rest = block.cloneNode(true) as HTMLElement;
      const range = document.createRange();
      range.setStart(block, 0);
      range.setEnd(t, m.index + m[0].length);
      head.append(range.cloneContents());
      // Mesmo caminho dentro da cópia, para tirar dela o que ficou na primeira parte.
      const path: number[] = [];
      for (let x: Node = t; x !== block; x = x.parentNode!) path.unshift([...x.parentNode!.childNodes].indexOf(x as ChildNode));
      const twin = path.reduce<Node>((x, i) => x.childNodes[i], rest);
      const cut = document.createRange();
      cut.setStart(rest, 0);
      cut.setEnd(twin, m.index + m[0].length);
      cut.deleteContents();
      rest.classList.add("mag-cont");
      return [head, rest];
    }
  }
  return [block, block.cloneNode(false) as HTMLElement];
}
const wordCount = (el: HTMLElement) => el.textContent?.match(/\S+/g)?.length ?? 0;

/** Imagens precisam das dimensões antes da medição. A que não carregar em 4 s sai da página (fica no texto corrido). */
async function sizeImages(root: HTMLElement) {
  await Promise.all(
    [...root.querySelectorAll("img")].map(async (img) => {
      const probe = new Image();
      probe.src = img.src;
      await Promise.race([probe.decode().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
      if (!probe.naturalWidth) return (img.closest("figure") ?? img).remove();
      img.setAttribute("width", String(probe.naturalWidth));
      img.setAttribute("height", String(probe.naturalHeight));
    }),
  );
}

/** `host` é um elemento fora da tela, dentro do documento, que recebe as páginas de medição. */
export async function paginate(host: HTMLElement, html: string, sheet: Sheet): Promise<BodyPage[]> {
  const root = document.createElement("div");
  root.innerHTML = html; // já sanitizado no servidor
  await Promise.all([sizeImages(root), document.fonts.load('400 16px "Source Serif 4"').catch(() => {}), document.fonts.ready]);
  // O sumário lista as seções; num texto sem seções, os intertítulos.
  const indexed = root.querySelector("h2") ? "h2" : "h3";
  // Capitular só quando o texto começa por letra (não por emoji ou aspas).
  const startsWithLetter = /^\s*\p{L}/u.test(root.querySelector("p")?.textContent ?? "");
  const queue = toBlocks(root);
  const width = sheet.w - 2 * sheet.mx;
  const height = sheet.h - sheet.top - sheet.bottom;

  const bannerEl = document.createElement("div");
  bannerEl.className = "mag-banner";
  bannerEl.style.width = `${width}px`;
  const body = document.createElement("div");
  body.className = "mag-body";
  Object.assign(body.style, { width: `${width}px`, columnCount: String(sheet.columns), columnGap: `${sheet.gap}px` });
  const frame = document.createElement("div");
  frame.className = `mag ${sheet.columns === 1 ? "mag-phone" : ""}`;
  frame.append(bannerEl, body);
  host.replaceChildren(frame);

  const pages: BodyPage[] = [];
  let banner: string | null = null;
  let bodyH = height;
  const open = (title: HTMLElement | null) => {
    body.replaceChildren();
    body.classList.toggle("mag-first", pages.length === 0 && startsWithLetter); // a capitular ocupa espaço e entra na medida
    bannerEl.replaceChildren(...(title ? [title.cloneNode(true)] : []));
    banner = title ? bannerEl.innerHTML : null;
    bodyH = Math.floor(height - (title ? bannerEl.offsetHeight : 0));
    body.style.height = `${bodyH}px`;
  };
  const close = () => {
    if (banner || body.childElementCount) pages.push({ banner, html: body.innerHTML, bodyH, sections: [...bannerEl.querySelectorAll("h2"), ...body.querySelectorAll(indexed)].map((h) => h.textContent!.trim()), dropCap: body.classList.contains("mag-first") });
  };
  const overflows = () => body.scrollWidth > body.clientWidth + 1 || body.scrollHeight > body.clientHeight + 1;
  const filled = () => {
    const last = body.lastElementChild?.getClientRects();
    if (!last?.length) return 0;
    const box = body.getBoundingClientRect();
    const r = last[last.length - 1];
    const column = Math.round((r.left - box.left) / (box.width / sheet.columns));
    return (column + (r.bottom - box.top) / box.height) / sheet.columns;
  };
  /** Título ou frase que anuncia o que vem ("Por exemplo:") não fica sozinho no fim da página. */
  const leadsOn = (el: Element | null) => !!el && (/^H[23]$/.test(el.tagName) || (el.tagName === "P" && /:$/.test(el.textContent?.trim() ?? "")));

  open(null);
  while (queue.length) {
    const block = queue.shift()!;
    if (block.tagName === "H2") {
      if (!body.childElementCount && !banner) {
        open(block);
        continue;
      }
      if (filled() > FULL_ENOUGH[sheet.columns]) {
        close();
        open(block);
        continue;
      }
    }
    body.append(block);
    if (!overflows()) continue;

    // Não coube: tenta deixar o começo aqui e levar o resto.
    const alone = body.childElementCount === 1;
    block.remove();
    let rest: HTMLElement = block;
    const words = wordCount(block);
    const divisible = alone || block.tagName === "P" || block.tagName === "UL" || block.tagName === "OL";
    const min = alone ? 1 : MIN_WORDS;
    if (divisible && !block.querySelector("img") && words >= min * 2) {
      let lo = 0;
      let hi = words - min;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const [head] = splitAt(block, mid);
        body.append(head);
        if (overflows()) hi = mid - 1;
        else lo = mid;
        head.remove();
      }
      if (lo >= min) {
        const [head, tail] = splitAt(block, lo);
        body.append(head);
        rest = tail;
      }
    }
    if (rest === block && alone) {
      // Indivisível e maior que a página inteira (imagem muito alta, tabela): fica, limitado pela moldura.
      body.append(block);
    } else {
      queue.unshift(rest);
      if (rest === block) {
        while (body.childElementCount > 1 && leadsOn(body.lastElementChild)) {
          const moved = body.lastElementChild as HTMLElement;
          moved.remove();
          queue.unshift(moved);
        }
      }
    }
    close();
    // Se a seção foi empurrada para cá, abre a página nova com ela em destaque.
    open(queue[0]?.tagName === "H2" ? queue.shift()! : null);
  }
  close();
  host.replaceChildren();
  return pages;
}
