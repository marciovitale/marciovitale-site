"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { FlipbookViewer } from "@/components/art/FlipbookViewer";
import { ActionForm } from "@/components/cms/ActionForm";
import { Badge, Button, Section, inputCls } from "@/components/cms/ui";
import { renderPage, type FlipbookInput, type FlipbookPageSpec, type PageSource } from "@/modules/art/flipbook-pages";
import { deleteFlipbookAction, saveFlipbookAction, unpublishFlipbookAction, type EditorResult } from "./actions";

type Work = PageSource & { code: string };
type Item = { key: number; page: FlipbookPageSpec };
type Props = {
  id: string;
  initial: FlipbookInput;
  released: boolean;
  pending: boolean;
  canRelease: boolean;
  collection: { id: string; isPublic: boolean };
  works: Work[];
  images: PageSource[];
  collections: { id: string; title: string; artworkIds: string[] }[];
};

let nextKey = 0;
const toItems = (pages: FlipbookPageSpec[]): Item[] => pages.map((page) => ({ key: nextKey++, page }));

export function FlipbookEditor({ id, initial, released: initialReleased, pending: initialPending, canRelease, collection, works, images, collections }: Props) {
  const [title, setTitle] = useState(initial.title);
  const [sort, setSort] = useState(initial.sort);
  const [items, setItems] = useState<Item[]>(() => toItems(initial.pages));
  const [released, setReleased] = useState(initialReleased);
  const [pending, setPending] = useState(initialPending);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [result, setResult] = useState<EditorResult | null>(null);
  const [busy, startTransition] = useTransition();
  const [preview, setPreview] = useState(false);
  const [dragKey, setDragKey] = useState<number | null>(null);

  const sources = useMemo(() => new Map<string, PageSource>([...works, ...images].map((s) => [s.id, s])), [works, images]);
  const input: FlipbookInput = useMemo(() => ({ title, sort, pages: items.map((i) => i.page) }), [title, sort, items]);
  const dirty = JSON.stringify(input) !== saved;
  const previewPages = useMemo(() => items.flatMap((i) => renderPage(i.page, sources) ?? []), [items, sources]);
  const isLive = (p: FlipbookPageSpec) => p.kind === "text" || Boolean(sources.get(p.kind === "artwork" ? p.artworkId : p.assetId)?.live);
  const hiddenCount = items.filter((i) => !isLive(i.page)).length;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function run(action: () => Promise<EditorResult>, sent?: string) {
    setResult(null);
    startTransition(async () => {
      const r = await action();
      setResult(r);
      if (!r.ok) return;
      setReleased(r.released);
      setPending(r.pending);
      if (sent) setSaved(sent);
    });
  }
  const save = (release: boolean) => run(() => saveFlipbookAction(id, input, release), JSON.stringify(input));

  function move(key: number, to: number) {
    setItems((list) => {
      const from = list.findIndex((i) => i.key === key);
      const target = Math.max(0, Math.min(list.length - 1, to));
      if (from < 0 || from === target) return list;
      const next = [...list];
      const [it] = next.splice(from, 1);
      next.splice(target, 0, it);
      return next;
    });
  }
  const patch = (key: number, page: FlipbookPageSpec) => setItems((l) => l.map((i) => (i.key === key ? { ...i, page } : i)));
  const add = (pages: FlipbookPageSpec[], atStart: boolean) => setItems((l) => (atStart ? [...toItems(pages), ...l] : [...l, ...toItems(pages)]));

  return (
    <>
      <div className="sticky top-0 z-20 mb-6 rounded border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={released ? "ok" : "warn"}>{released ? "Liberado no site" : "Não liberado"}</Badge>
          {released && (pending || dirty) && <Badge>o site mostra a versão anterior</Badge>}
          {dirty && <Badge tone="warn">não salvo</Badge>}
          <span className="grow" />
          <Button type="button" variant="secondary" onClick={() => setPreview((p) => !p)} aria-expanded={preview}>{preview ? "Fechar prévia" : "Ver prévia"}</Button>
          <Button type="button" variant="secondary" disabled={busy || !dirty} onClick={() => save(false)}>Salvar montagem</Button>
          {canRelease && released && <Button type="button" variant="danger" disabled={busy} onClick={() => run(() => unpublishFlipbookAction(id))}>Retirar do site</Button>}
          {canRelease && (!released || pending || dirty) && <Button type="button" disabled={busy} onClick={() => save(true)}>{released ? "Liberar esta versão" : "Liberar no site"}</Button>}
        </div>
        {result && (result.ok ? <p role="status" className="mt-2 text-sm text-green-800">{result.message}</p> : <p role="alert" className="mt-2 text-sm text-red-700">{result.error}</p>)}
        {!collection.isPublic && <p className="mt-2 text-xs text-muted">A coleção ainda não é pública. Mesmo liberado, o flipbook só aparece quando a coleção for publicada.</p>}
        {hiddenCount > 0 && <p className="mt-2 text-xs text-muted">{hiddenCount} {hiddenCount === 1 ? "página não aparece" : "páginas não aparecem"} no site, porque a obra ou a imagem ainda não está publicada.</p>}
      </div>

      {preview && (
        <Section title="Prévia" description="Mostra a montagem atual, inclusive páginas ainda não publicadas.">
          {previewPages.length ? <FlipbookViewer pages={previewPages} title={title} /> : <p className="text-sm text-muted">Inclua páginas para ver a prévia.</p>}
        </Section>
      )}

      <Section title="Dados">
        <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
          <label className="block text-sm font-medium">Título<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={inputCls} /></label>
          <label className="block text-sm font-medium">Ordem na coleção<input type="number" min={0} max={999} value={sort} onChange={(e) => setSort(Math.max(0, Math.min(999, Math.trunc(Number(e.target.value)) || 0)))} className={inputCls} /></label>
        </div>
      </Section>

      <Section title={`Páginas (${items.length})`} description="Arraste para reordenar, use as setas ou digite a posição. No computador, as páginas abrem em dupla: 1 e 2, 3 e 4.">
        {items.length === 0 && <p className="text-sm text-muted">Nenhuma página ainda. Inclua obras abaixo.</p>}
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {items.map((it, i) => (
            <li
              key={it.key}
              draggable
              onDragStart={(e) => { setDragKey(it.key); e.dataTransfer.effectAllowed = "move"; }}
              onDragEnd={() => setDragKey(null)}
              onDragOver={(e) => { if (dragKey !== null) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragKey !== null) move(dragKey, i); setDragKey(null); }}
              className={`flex cursor-grab flex-col rounded border bg-canvas p-2 text-xs ${dragKey === it.key ? "border-navy opacity-50" : "border-line"}`}
            >
              <PageCard item={it} index={i} total={items.length} source={it.page.kind === "text" ? undefined : sources.get(it.page.kind === "artwork" ? it.page.artworkId : it.page.assetId)} live={isLive(it.page)} onMove={move} onPatch={patch} onRemove={(key) => setItems((l) => l.filter((x) => x.key !== key))} />
            </li>
          ))}
        </ol>
      </Section>

      <AddPages works={works} images={images} collections={collections} collectionId={collection.id} used={items.map((i) => i.page)} onAdd={add} />

      {!released && (
        <ActionForm action={() => deleteFlipbookAction(id)} confirm="Excluir este flipbook? As obras e imagens não são apagadas.">
          <Button variant="danger">Excluir flipbook</Button>
        </ActionForm>
      )}
    </>
  );
}

function PageCard({ item, index, total, source, live, onMove, onPatch, onRemove }: { item: Item; index: number; total: number; source?: PageSource; live: boolean; onMove: (key: number, to: number) => void; onPatch: (key: number, p: FlipbookPageSpec) => void; onRemove: (key: number) => void }) {
  const { key, page } = item;
  const n = index + 1;
  const name = page.kind === "text" ? page.title || page.body.slice(0, 40) || "Página em branco" : source?.title ?? "Obra ou imagem removida";
  const btn = "rounded border border-line bg-white px-2 py-1 disabled:opacity-40";
  return (
    <>
      <div className="flex aspect-[4/5] items-center justify-center overflow-hidden rounded-sm bg-[#fbfaf6] p-1 text-center">
        {page.kind === "text" ? (
          <span className="font-serif text-sm text-navy">{name}</span>
        ) : source?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={source.url} alt={source.alt} loading="lazy" draggable={false} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-muted">sem imagem</span>
        )}
      </div>
      <p className="mt-2 truncate font-medium" title={name}>{n}. {name}</p>
      {!live && <p className="text-amber-900">não aparece no site ainda</p>}
      <div className="mt-2 flex items-center gap-1">
        <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(key, index - 1)} aria-label={`Mover página ${n} para trás`}>←</button>
        <input
          key={n}
          type="number"
          min={1}
          max={total}
          defaultValue={n}
          aria-label={`Posição da página ${n}`}
          className="w-full min-w-0 rounded border border-line bg-white px-1 py-1 text-center"
          onBlur={(e) => { const to = Math.trunc(Number(e.target.value)); if (to >= 1) onMove(key, to - 1); else e.target.value = String(n); }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        />
        <button type="button" className={btn} disabled={index === total - 1} onClick={() => onMove(key, index + 1)} aria-label={`Mover página ${n} para a frente`}>→</button>
        <button type="button" className={`${btn} text-red-700`} onClick={() => onRemove(key)} aria-label={`Tirar página ${n}`}>✕</button>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-navy">{page.kind === "text" ? "Editar texto" : "Legenda"}</summary>
        {page.kind === "text" ? (
          <>
            <input value={page.title} maxLength={120} placeholder="Título" aria-label={`Título da página ${n}`} onChange={(e) => onPatch(key, { ...page, title: e.target.value })} className={inputCls} />
            <textarea value={page.body} maxLength={700} rows={5} placeholder="Texto" aria-label={`Texto da página ${n}`} onChange={(e) => onPatch(key, { ...page, body: e.target.value })} className={inputCls} />
          </>
        ) : (
          <>
            <input value={page.caption ?? ""} maxLength={200} disabled={page.kind === "artwork" && page.hideCaption} placeholder={page.kind === "artwork" ? source?.title : "Sem legenda"} aria-label={`Legenda da página ${n}`} onChange={(e) => onPatch(key, { ...page, caption: e.target.value || null })} className={inputCls} />
            {page.kind === "artwork" && <label className="mt-1 flex items-center gap-1"><input type="checkbox" checked={page.hideCaption} onChange={(e) => onPatch(key, { ...page, hideCaption: e.target.checked })} /> sem legenda</label>}
          </>
        )}
      </details>
    </>
  );
}

function AddPages({ works, images, collections, collectionId, used, onAdd }: { works: Work[]; images: PageSource[]; collections: Props["collections"]; collectionId: string; used: FlipbookPageSpec[]; onAdd: (p: FlipbookPageSpec[], atStart: boolean) => void }) {
  const [tab, setTab] = useState<"artwork" | "image" | "text">("artwork");
  const [col, setCol] = useState(collectionId);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [atStart, setAtStart] = useState(false);
  const [text, setText] = useState({ title: "", body: "" });

  const usedIds = new Set(used.map((p) => (p.kind === "artwork" ? p.artworkId : p.kind === "image" ? p.assetId : "")));
  const byId = new Map(works.map((w) => [w.id, w]));
  const base: PageSource[] = tab === "image" ? images : col ? (collections.find((c) => c.id === col)?.artworkIds ?? []).flatMap((a) => byId.get(a) ?? []) : works;
  const needle = q.trim().toLowerCase();
  const list = base.filter((s) => !usedIds.has(s.id) && (!needle || `${s.title} ${byId.get(s.id)?.code ?? ""}`.toLowerCase().includes(needle)));
  const chosen = list.filter((s) => picked.includes(s.id)).map((s) => s.id);
  // Mantém a ordem em que foram clicadas.
  const ordered = picked.filter((p) => chosen.includes(p));

  const addIds = (ids: string[]) => {
    onAdd(ids.map((x) => (tab === "image" ? { kind: "image", assetId: x, caption: null } : { kind: "artwork", artworkId: x, caption: null, hideCaption: false })), atStart);
    setPicked([]);
  };
  const tabs = [["artwork", "Obras"], ["image", "Imagens da Mídia"], ["text", "Página de texto"]] as const;

  return (
    <Section title="Incluir páginas">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tabs.map(([k, l]) => <Button key={k} type="button" variant={tab === k ? "primary" : "secondary"} aria-pressed={tab === k} onClick={() => { setTab(k); setPicked([]); }}>{l}</Button>)}
        <label className="ml-auto text-sm">Incluir <select value={atStart ? "start" : "end"} onChange={(e) => setAtStart(e.target.value === "start")} className="rounded border border-line bg-white px-2 py-1"><option value="end">no fim</option><option value="start">no começo</option></select></label>
      </div>
      {tab === "text" ? (
        <div className="max-w-xl space-y-3">
          <label className="block text-sm font-medium">Título<input value={text.title} maxLength={120} onChange={(e) => setText({ ...text, title: e.target.value })} className={inputCls} /></label>
          <label className="block text-sm font-medium">Texto<textarea value={text.body} maxLength={700} rows={5} onChange={(e) => setText({ ...text, body: e.target.value })} className={inputCls} /><span className="mt-1 block text-xs font-normal text-muted">Até 700 caracteres. Deixe tudo vazio para uma página em branco.</span></label>
          <Button type="button" onClick={() => { onAdd([{ kind: "text", ...text }], atStart); setText({ title: "", body: "" }); }}>Incluir página</Button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-end gap-3 text-sm">
            {tab === "artwork" && (
              <label>Coleção<select value={col} onChange={(e) => setCol(e.target.value)} className={inputCls}><option value="">Todo o acervo</option>{collections.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
            )}
            <label>Buscar<input type="search" value={q} onChange={(e) => setQ(e.target.value)} className={inputCls} /></label>
            <Button type="button" disabled={ordered.length === 0} onClick={() => addIds(ordered)}>Incluir selecionadas ({ordered.length})</Button>
            <Button type="button" variant="secondary" disabled={list.length === 0} onClick={() => addIds(list.map((s) => s.id))}>Incluir todas ({list.length})</Button>
          </div>
          {list.length === 0 && <p className="text-sm text-muted">{tab === "image" ? "Nenhuma imagem avulsa disponível. Envie arquivos em Mídia." : "Todas as obras deste filtro já estão no flipbook."}</p>}
          <ul className="grid max-h-[32rem] grid-cols-3 gap-2 overflow-auto md:grid-cols-6 xl:grid-cols-8">
            {list.map((s) => {
              const on = ordered.indexOf(s.id);
              return (
                <li key={s.id}>
                  <button type="button" aria-pressed={on >= 0} onClick={() => setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))} className={`relative block w-full rounded border-2 bg-canvas p-1 text-left text-xs ${on >= 0 ? "border-navy" : "border-line"}`}>
                    <span className="flex aspect-square items-center justify-center overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {s.url ? <img src={s.url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" /> : <span className="text-muted">sem imagem</span>}
                    </span>
                    <span className="mt-1 block truncate" title={s.title}>{s.title}</span>
                    {!s.live && <span className="block text-amber-900">não publicada</span>}
                    {on >= 0 && <span className="absolute right-1 top-1 rounded-full bg-navy px-2 py-0.5 text-white">{on + 1}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Section>
  );
}
