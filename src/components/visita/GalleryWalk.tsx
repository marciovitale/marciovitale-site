"use client";

import "./gallery-walk.css";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Floor, FloorRef, WallItem } from "@/modules/visita/types";

/* Mundo em unidades CSS: corredor de 1000 de largura, câmera na origem olhando para -z. */
const LEN = 4200;
const WALK = 3450;
const HW = 500;
const FLOOR_Y = 330;
const CEIL_Y = -290;
const START = -700;
const PANEL = 200;

const place = (x: number, y: number, z: number, r = ""): CSSProperties => ({ transform: `translate3d(${x}px,${y}px,${z}px) ${r} translate(-50%,-50%)` });

type AlbumItem = Extract<WallItem, { kind: "album" }>;
type Overlay =
  | null
  | { kind: "list" }
  | { kind: "video"; src: string; title: string }
  | { kind: "spotify"; artistId: string; url: string }
  | { kind: "album"; album: AlbumItem };

const ARTIST_URL = "https://open.spotify.com/artist/4GgEMaqd6EhejgwumQU7JT";

export function GalleryWalk({ floor, floors }: { floor: Floor; floors: FloorRef[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const progRef = useRef<HTMLElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const headRef = useRef({ target: 0 });
  const kickRef = useRef<() => void>(() => {});
  const [overlay, setOverlay] = useState<Overlay>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current!, world = worldRef.current!, track = trackRef.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    type Obj = { e: HTMLElement; x: number; d: number; kind: string; on: boolean; v: HTMLVideoElement | null };
    const objs: Obj[] = Array.from(world.children as HTMLCollectionOf<HTMLElement>).map((e) => ({
      e, x: Number(e.dataset.x), d: Number(e.dataset.d), kind: e.dataset.k ?? "", on: true, v: e.querySelector("video[data-loop]"),
    }));
    let z = 0, tz = 0, head = 0, par = 0, tpar = 0, P = 800, raf = 0, edge = 0;
    const h = headRef.current;
    h.target = 0;

    const frame = () => {
      raf = 0;
      const rm = reduce.matches;
      if (edge && !rm) h.target += edge;
      z += (tz - z) * (rm ? 1 : 0.09);
      head += (h.target - head) * (rm ? 1 : 0.12);
      par += (tpar - par) * 0.1;
      const yaw = head + (rm ? 0 : par);
      const bob = rm ? 0 : Math.sin(z / 85) * Math.min(4, Math.abs(tz - z) / 30);
      world.style.transform = `translateZ(${P}px) rotateY(${yaw}deg) translate3d(0,${bob}px,${z}px)`;
      const a = (yaw * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a);
      const r = stage.getBoundingClientRect();
      const inView = r.bottom > 0 && r.top < window.innerHeight;
      for (const o of objs) {
        // profundidade no espaço da câmera: negativo = à frente. Painéis que cruzam o plano da câmera ficam ocultos.
        const zc = -o.x * s + (z - o.d) * c;
        const v = o.kind === "item" ? zc < -60 : o.kind === "fc" ? zc < -110 : zc < 90;
        if (v !== o.on) { o.on = v; o.e.style.visibility = v ? "" : "hidden"; }
        if (o.v) {
          const want = v && inView && zc > -2200 && !rm && !o.v.dataset.user;
          if (want && o.v.paused) o.v.play().catch(() => {});
          else if (!want && !o.v.paused && !o.v.dataset.user) o.v.pause();
        }
      }
      if (progRef.current) progRef.current.style.width = `${(z / WALK) * 100}%`;
      needleRef.current?.setAttribute("transform", `rotate(${-yaw})`);
      if (edge || Math.abs(tz - z) > 0.5 || Math.abs(h.target - head) > 0.05 || Math.abs(tpar - par) > 0.05) kick();
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    kickRef.current = kick;

    const onScroll = () => {
      const rr = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      tz = Math.min(1, Math.max(0, -rr.top / total)) * WALK;
      kick();
    };
    const size = () => {
      // O cabeçalho do site é fixo no topo: a cena começa logo abaixo dele.
      const header = document.querySelector<HTMLElement>("body > header, header.sticky, header[data-site-header]");
      const top = header && getComputedStyle(header).position !== "static" ? header.getBoundingClientRect().height : 0;
      stage.style.top = `${top}px`;
      stage.style.height = `calc(100svh - ${top}px)`;
      P = Math.max(420, Math.min(900, stage.clientWidth * 0.62));
      stage.style.perspective = `${P}px`;
      kick();
    };

    let down: { x: number; h: number; moved: boolean } | null = null;
    const onDown = (e: PointerEvent) => {
      stage.classList.remove("gw-dragged");
      if ((e.target as HTMLElement).closest(".gw-hud,.gw-ov,button,video")) return;
      down = { x: e.clientX, h: h.target, moved: false };
      stage.classList.add("gw-drag");
    };
    const onUp = () => { down = null; stage.classList.remove("gw-drag"); };
    const onMove = (e: PointerEvent) => {
      const rr = stage.getBoundingClientRect();
      const mx = (e.clientX - rr.left) / rr.width;
      if (down) {
        if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
        h.target = down.h + (e.clientX - down.x) * -0.25;
        edge = 0; tpar = 0;
      } else if (e.pointerType === "mouse" && !reduce.matches && !(e.target as HTMLElement).closest(".gw-hud,.gw-ov")) {
        tpar = (mx - 0.5) * 20;
        edge = mx < 0.08 ? -1.1 : mx > 0.92 ? 1.1 : 0;
      } else { edge = 0; tpar = 0; }
      kick();
    };
    // Um arrasto para girar não deve abrir o link sob o cursor.
    const onClickCapture = (e: MouseEvent) => { if (stage.classList.contains("gw-dragged")) { e.preventDefault(); e.stopPropagation(); stage.classList.remove("gw-dragged"); } };
    const onUpCapture = () => { if (down?.moved) stage.classList.add("gw-dragged"); };
    const onLeave = () => { edge = 0; tpar = 0; kick(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== stage) return;
      const step = reduce.matches ? 90 : 15;
      if (e.key === "ArrowLeft") { h.target -= step; e.preventDefault(); }
      else if (e.key === "ArrowRight") { h.target += step; e.preventDefault(); }
      else if (e.key === "ArrowUp") { window.scrollBy(0, -140); e.preventDefault(); }
      else if (e.key === "ArrowDown") { window.scrollBy(0, 140); e.preventDefault(); }
      kick();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerup", onUpCapture, true);
    window.addEventListener("pointerup", onUp);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("click", onClickCapture, true);
    stage.addEventListener("keydown", onKey);
    reduce.addEventListener("change", kick);
    const ro = new ResizeObserver(size);
    ro.observe(stage);
    size();
    onScroll();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerup", onUpCapture, true);
      window.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("click", onClickCapture, true);
      stage.removeEventListener("keydown", onKey);
      reduce.removeEventListener("change", kick);
    };
  }, [floor.slug]);

  const turn = (deg: number) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    headRef.current.target += reduce ? Math.sign(deg) * 90 : deg;
    kickRef.current();
  };
  const recenter = () => { headRef.current.target = Math.round(headRef.current.target / 360) * 360; kickRef.current(); };
  const open = (o: Overlay) => { lastFocus.current = document.activeElement as HTMLElement; setOverlay(o); };
  const close = () => { setOverlay(null); lastFocus.current?.focus(); };
  const goTo = (item: WallItem | null) => {
    const track = trackRef.current!;
    const total = track.offsetHeight - window.innerHeight;
    const d = item ? item.d - 650 : WALK;
    headRef.current.target = item ? (item.side === "L" ? -90 : 90) : 0;
    setOverlay(null);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: track.offsetTop + Math.max(0, Math.min(1, d / WALK)) * total, behavior: reduce ? "auto" : "smooth" });
    kickRef.current();
    stageRef.current?.focus();
  };

  const panels: ReactNode[] = [];
  for (let d = START; d < LEN; d += PANEL) {
    const c = -(d + PANEL / 2), dd = d + PANEL / 2;
    panels.push(
      <div key={`l${d}`} className="gw-pl" data-x={-HW} data-d={dd} data-k="w" style={place(-HW, 0, c, "rotateY(90deg)")} />,
      <div key={`r${d}`} className="gw-pr" data-x={HW} data-d={dd} data-k="w" style={place(HW, 0, c, "rotateY(-90deg)")} />,
      <div key={`f${d}`} className="gw-pf" data-x={0} data-d={dd} data-k="fc" style={place(0, FLOOR_Y, c, "rotateX(90deg)")} />,
      <div key={`c${d}`} className="gw-pc" data-x={0} data-d={dd} data-k="fc" style={place(0, CEIL_Y, c, "rotateX(-90deg)")} />,
    );
  }

  return (
    <div ref={trackRef} className="gw-track">
      <div
        ref={stageRef}
        className="gw-stage"
        tabIndex={0}
        role="region"
        aria-roledescription="galeria navegável"
        aria-label={`${floor.name}, ${floor.title}. Role a página para caminhar; setas esquerda e direita giram a visão. A visita guiada lista todas as paradas.`}
      >
        <div ref={worldRef} className="gw-world" style={{ "--gw-wall": floor.wall } as CSSProperties}>
          {panels}
          {floor.items.map((it, i) => {
            const x = it.side === "L" ? -HW + 2 : HW - 2;
            return (
              <div key={i} data-x={x} data-d={it.d} data-k="item" style={place(x, -30, -it.d, it.side === "L" ? "rotateY(90deg)" : "rotateY(-90deg)")}>
                <Item it={it} onVideo={(src, title) => open({ kind: "video", src, title })} onSpotify={(artistId, url) => open({ kind: "spotify", artistId, url })} onAlbum={(album) => open({ kind: "album", album })} />
              </div>
            );
          })}
          <div data-x={0} data-d={LEN} data-k="end" style={place(0, 20, -LEN)}>
            <div className="gw-end">
              <div className="gw-door" />
              <nav className="gw-dir" aria-label="Elevador: pavimentos">
                <b>Elevador</b>
                {floors.map((f) => (
                  <Link key={f.slug} href={f.slug === "terreo" ? "/visita" : `/visita/${f.slug}`} aria-current={f.slug === floor.slug ? "page" : undefined} scroll>
                    {f.name} · {f.title}
                  </Link>
                ))}
              </nav>
            </div>
          </div>
          <div data-x={0} data-d={START} data-k="end" style={place(0, 20, -START, "rotateY(180deg)")}>
            <div className="gw-entr">Entrada<span>{floor.name} · você veio por aqui</span></div>
          </div>
        </div>

        <div className="gw-hud top">
          <div className="gw-floor">{floor.name}<small>{floor.title}</small></div>
          <button type="button" className="gw-btn" onClick={() => open({ kind: "list" })}>Visita guiada (lista)</button>
          <a className="gw-btn" href="#depois-da-visita">Pular passeio</a>
        </div>
        <div className="gw-hud bot">
          <button type="button" className="gw-btn ic" onClick={() => turn(-30)} aria-label="Girar à esquerda">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className="gw-btn ic" onClick={recenter} aria-label="Bússola: olhar para a frente">
            <svg width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true"><circle r="13" fill="none" stroke="#2d2c47" strokeWidth="1.5" /><g ref={needleRef}><path d="M0-11 4 0H-4z" fill="#b8862a" /><path d="M0 11 4 0H-4z" fill="#2d2c47" /></g></svg>
          </button>
          <button type="button" className="gw-btn ic" onClick={() => turn(30)} aria-label="Girar à direita">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <button type="button" className="gw-btn" onClick={() => turn(180)}>Olhar para trás</button>
          <div className="gw-prog" aria-hidden="true"><i ref={progRef} /></div>
          <p className="gw-hint">Role para caminhar · arraste ou leve o mouse às bordas para girar 360º · setas do teclado também funcionam · o elevador fica no fim do corredor</p>
        </div>

        {overlay && (
          <div className="gw-ov" role="dialog" aria-modal="true" aria-labelledby="gw-ov-t" onKeyDown={(e) => e.key === "Escape" && close()}>
            <div>
              {overlay.kind === "list" && (
                <>
                  <h2 id="gw-ov-t">Visita guiada · {floor.name}</h2>
                  <p>A mesma visita em lista, sem movimento. Cada item leva à parada no corredor.</p>
                  <ol>
                    {floor.items.map((it, i) => (
                      <li key={i}><button type="button" className="underline" onClick={() => goTo(it)}>{label(it)}</button> · parede {it.side === "L" ? "esquerda" : "direita"}</li>
                    ))}
                    <li><button type="button" className="underline" onClick={() => goTo(null)}>Elevador e outros pavimentos</button></li>
                  </ol>
                </>
              )}
              {overlay.kind === "video" && (
                <>
                  <h2 id="gw-ov-t">{overlay.title}</h2>
                  <video src={overlay.src} controls autoPlay playsInline />
                </>
              )}
              {overlay.kind === "spotify" && (
                <>
                  <h2 id="gw-ov-t">Marcio Vitale no Spotify</h2>
                  <iframe title="Player do Spotify" src={`https://open.spotify.com/embed/artist/${overlay.artistId}?utm_source=generator&theme=0`} height="420" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
                  <p className="mt-2 text-sm"><a className="underline" href={overlay.url} target="_blank" rel="noopener noreferrer">Abrir no Spotify</a></p>
                </>
              )}
              {overlay.kind === "album" && <AlbumPanel album={overlay.album} />}
              <button type="button" className="gw-x" onClick={close} autoFocus>Fechar</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function label(it: WallItem): string {
  switch (it.kind) {
    case "art": return it.title;
    case "tv": return `Vídeo: ${it.title}`;
    case "spotify": return "Player do Spotify";
    case "album": return `Álbum: ${it.title}`;
    default: return it.title;
  }
}

function Item({ it, onVideo, onSpotify, onAlbum }: { it: WallItem; onVideo: (src: string, title: string) => void; onSpotify: (id: string, url: string) => void; onAlbum: (a: AlbumItem) => void }) {
  if (it.kind === "plaque") return <div className="gw-plaque"><b>{it.title}</b><span>{it.sub}</span></div>;
  if (it.kind === "link")
    return <Link href={it.href} className={`gw-card${it.dark ? " dark" : ""}`}><b>{it.title}</b>{it.sub && <span>{it.sub}</span>}</Link>;
  if (it.kind === "spotify")
    return (
      <div className="gw-sp">
        <b>Ouça no Spotify</b>
        <p>O player oficial carrega só quando você clicar (conteúdo de terceiros).</p>
        <button type="button" onClick={() => onSpotify(it.artistId, it.url)}>Abrir player</button>
      </div>
    );
  if (it.kind === "tv") return <Tv it={it} onVideo={onVideo} />;
  if (it.kind === "album")
    return (
      <div className="gw-spot">
        <button type="button" className="gw-album" onClick={() => onAlbum(it)} aria-label={`${it.title}: ouvir, ver letras, seguir e compartilhar`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- capa dentro de cena 3D, tamanho fixo */}
          {it.cover ? <img src={it.cover} alt={`Capa de ${it.title}`} loading="lazy" decoding="async" draggable={false} /> : <i aria-hidden="true" />}
        </button>
        <div className="gw-lab"><b>{it.title}</b>{it.albumId ? "ouvir · letras · compartilhar" : "prévia · cadastre o álbum no CMS"}</div>
      </div>
    );
  const frame = (
    <span className="gw-art" style={{ width: it.w, height: it.h }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem dentro de cena 3D, tamanho fixo */}
      {it.img ? <img src={it.img.url} alt={it.img.alt} loading="lazy" decoding="async" draggable={false} /> : <i aria-hidden="true" />}
    </span>
  );
  return (
    <div className="gw-spot">
      {it.href ? <Link href={it.href} aria-label={`${it.title}: ver obra`}>{frame}</Link> : frame}
      <div className="gw-lab"><b>{it.title}</b>{it.caption}</div>
    </div>
  );
}

function Tv({ it, onVideo }: { it: Extract<WallItem, { kind: "tv" }>; onVideo: (src: string, title: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { delete v.dataset.user; v.play().catch(() => {}); setPaused(false); }
    else { v.dataset.user = "1"; v.pause(); setPaused(true); }
  };
  return (
    <div className="gw-tv">
      <video ref={ref} data-loop muted loop playsInline preload="none" poster={it.poster} src={it.loop} aria-label={`${it.title}, vídeo sem som em loop`} />
      <div className="gw-cap">
        <button type="button" onClick={toggle}>{paused ? "Reproduzir" : "Pausar"}</button>
        <button type="button" onClick={() => onVideo(it.full, it.title)}>Assistir com som</button>
        <Link href={it.cta.href}>{it.cta.label}</Link>
      </div>
    </div>
  );
}

function AlbumPanel({ album }: { album: AlbumItem }) {
  const [tab, setTab] = useState<"ouvir" | "letra">("ouvir");
  const [shared, setShared] = useState("");
  const share = async () => {
    const url = new URL(album.href ?? "/musica-composicao", window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({ title: album.title, text: `${album.title}, de Marcio Vitale`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copiado.");
    } catch {
      setShared(url);
    }
  };
  if (!album.albumId)
    return (
      <>
        <h2 id="gw-ov-t">{album.title}</h2>
        <p>Espaço reservado na prévia. Cadastre o álbum em Conteúdo, tipo Música, com o link do Spotify em &quot;Link externo&quot; e as letras no corpo do texto.</p>
      </>
    );
  return (
    <>
      <h2 id="gw-ov-t">{album.title}</h2>
      <div className="gw-tabs" role="tablist" aria-label="Álbum">
        <button type="button" role="tab" aria-selected={tab === "ouvir"} onClick={() => setTab("ouvir")}>Ouvir</button>
        <button type="button" role="tab" aria-selected={tab === "letra"} onClick={() => setTab("letra")}>Letras</button>
      </div>
      {tab === "ouvir" ? (
        <iframe title={`Player do Spotify: ${album.title}`} src={`https://open.spotify.com/embed/album/${album.albumId}?utm_source=generator&theme=0`} height="380" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
      ) : album.lyricsHtml ? (
        <div className="gw-lyrics prose-mv" dangerouslySetInnerHTML={{ __html: album.lyricsHtml }} />
      ) : (
        <p>As letras deste álbum ainda não foram publicadas.</p>
      )}
      <div className="gw-acts">
        <a href={ARTIST_URL} target="_blank" rel="noopener noreferrer">Seguir no Spotify</a>
        <button type="button" onClick={share}>Compartilhar</button>
        <a className="sec" href={album.url} target="_blank" rel="noopener noreferrer">Abrir álbum no Spotify</a>
        {album.href && <Link className="sec" href={album.href}>Página do álbum</Link>}
      </div>
      {shared && <p className="mt-2 text-sm" role="status">{shared}</p>}
    </>
  );
}
