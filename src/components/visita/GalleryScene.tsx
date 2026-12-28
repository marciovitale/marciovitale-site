"use client";
/* eslint-disable react-hooks/refs, react-hooks/immutability, react-hooks/set-state-in-effect -- a cena 3D é controlada de forma imperativa (estado mutável fora do React, como no R3F) */

import "./gallery-scene.css";
import { Canvas } from "@react-three/fiber";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Floor, FloorRef, WallItem } from "@/modules/visita/types";
import { HoloPanel, LedPanel } from "./LedPanel";
import { CAR_Z, EYE, ROOM, START_Z, ambienceFor, furnitureSpots, layoutFloor, ledFill, nearestPiece, pushOut, route, viewNodes, walkBounds } from "./scene/layout";
import { World, animate, busy, makeCtl, pathLength, type Ctl } from "./scene/World";
import { useLed } from "./useLed";

const ARTIST_URL = "https://open.spotify.com/artist/4GgEMaqd6EhejgwumQU7JT";
const ARRIVE_KEY = "gw-arrive";
const floorHref = (slug: string) => (slug === "terreo" ? "/visita" : `/visita/${slug}`);

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function GalleryScene({ floor, floors, preview }: { floor: Floor; floors: FloorRef[]; preview: boolean }) {
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const [ok, setOk] = useState<boolean | null>(null);
  const ctlRef = useRef<Ctl | null>(null);
  const { placed, plan } = useMemo(() => layoutFloor(floor.items), [floor.items]);
  const [aspect, setAspect] = useState(1.6);
  const compact = aspect < 0.9;
  const amb = ambienceFor(floor.slug);
  const nodes = useMemo(() => viewNodes(placed, amb, plan, aspect), [placed, amb, plan, aspect]);
  const displays = useMemo(() => nodes.flatMap((n, i) => (n.display ? [i] : [])), [nodes]);
  const [cur, setCur] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [panel, setPanel] = useState<null | "list" | "elevator">(null);
  const [videos, setVideos] = useState<Record<number, HTMLVideoElement>>({});
  const [holoTrue, setHoloTrue] = useState(true);
  const [holoBig, setHoloBig] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const lastWheel = useRef(0);
  const ledIdx = placed.findIndex((p) => p.it.kind === "led");
  const ledItem = placed[ledIdx]?.it;
  const led = useLed(ledItem?.kind === "led" ? ledItem : null);
  const [cinema, setCinema] = useState(false);
  const holoIdx = placed.findIndex((p) => p.it.kind === "holo");
  const holoItem = placed[holoIdx]?.it;
  const holoWorks = holoItem?.kind === "holo" ? holoItem.works : null;
  const [holoAt, setHoloAt] = useState(0);
  const holoWork = holoWorks?.[(holoAt + Math.floor(holoWorks.length / 2)) % holoWorks.length] ?? null;

  /* ---------- montagem: WebGL, movimento reduzido, chegada pelo elevador */
  useEffect(() => {
    const r = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctl = makeCtl(r);
    const arriving = sessionStorage.getItem(ARRIVE_KEY) === floor.slug;
    sessionStorage.removeItem(ARRIVE_KEY);
    if (arriving) {
      Object.assign(ctl.pose, { x: 0, z: CAR_Z, yaw: 0, doors: 0, fade: 1 });
      animate(ctl, { fade: 0 }, 0.6);
      animate(ctl, { doors: 1 }, 1.0);
      animate(ctl, { z: START_Z }, 1.5);
      animate(ctl, { doors: 0 }, 0.9);
    } else Object.assign(ctl.pose, { x: 0, z: START_Z, yaw: 0 });
    ctl.pose.pitch = plan.room ? -0.06 : 0;
    ctlRef.current = ctl;
    setOk(hasWebGL());
  }, [floor.slug, plan]);

  /* ---------- palco fixo: ocupa a tela abaixo do cabeçalho */
  useEffect(() => {
    const size = () => {
      const header = document.querySelector<HTMLElement>("body > header, header.sticky, header[data-site-header]");
      const top = header && getComputedStyle(header).position !== "static" ? header.getBoundingClientRect().height : 0;
      const h = Math.max(420, window.innerHeight - top);
      setHeight(h);
      setAspect(window.innerWidth / h);
    };
    size();
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, []);

  /* ---------- TVs: vídeo local sem som em loop */
  useEffect(() => {
    const made: Record<number, HTMLVideoElement> = {};
    placed.forEach((p) => {
      if (p.it.kind !== "tv") return;
      const v = document.createElement("video");
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.poster = p.it.poster;
      v.src = p.it.loop;
      v.dataset.loop = p.it.loop;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) v.play().catch(() => {});
      made[p.idx] = v;
    });
    setVideos(made);
    return () => Object.values(made).forEach((v) => (v.pause(), v.removeAttribute("src"), v.load()));
  }, [placed]);

  const ctl = ctlRef.current;

  /* ---------- holograma central: troca de obra sozinho, menos enquanto o visitante lê a ficha */
  const holoOpen = selected !== null && selected === holoIdx;
  const holoCount = holoWorks?.length ?? 0;
  useEffect(() => {
    if (holoCount < 2 || holoOpen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => !document.hidden && setHoloAt((i) => i + 1), 14000);
    return () => window.clearInterval(id);
  }, [holoCount, holoOpen]);

  /* ---------- a música espera enquanto uma audiodescrição toca */
  const holdMusic = led.hold;
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const start = () => holdMusic(true);
    const stop = () => holdMusic([...el.querySelectorAll("audio")].some((a) => !a.paused && !a.ended));
    el.addEventListener("play", start, true);
    el.addEventListener("pause", stop, true);
    el.addEventListener("ended", stop, true);
    return () => {
      el.removeEventListener("play", start, true);
      el.removeEventListener("pause", stop, true);
      el.removeEventListener("ended", stop, true);
    };
  }, [ok, holdMusic]);

  /* ---------- navegação */
  const goTo = useCallback(
    (i: number) => {
      const c = ctlRef.current;
      if (!c || busy(c)) return;
      const n = nodes[i];
      if (!n) return;
      const here = c.pose;
      const path = route([here.x, here.z], [n.x, n.z], plan);
      const dist = pathLength(path);
      setCur(i);
      animate(c, { x: n.x, z: n.z, yaw: n.yaw, pitch: n.pitch ?? 0, y: EYE }, Math.min(plan.room ? 3.2 : 1.8, 0.55 + dist * 0.14), undefined, path);
    },
    [nodes, plan],
  );

  const stopAudio = () => {
    document.querySelectorAll<HTMLAudioElement>(".gs-panel audio").forEach((a) => a.pause());
  };

  const leaveCinema = useCallback(() => {
    setCinema(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  /** Tela cheia: some a interface e o painel ocupa a tela. No iPhone, sem a API do navegador, vale só o CSS. */
  const enterCinema = () => {
    setCinema(true);
    stageRef.current?.requestFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    const onChange = () => !document.fullscreenElement && setCinema(false);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  // Virou o celular ou entrou em tela cheia: reenquadra o painel.
  const ledOpen = selected !== null && selected === ledIdx;
  useEffect(() => {
    const c = ctlRef.current;
    const n = nodes.find((x) => x.item === ledIdx);
    if (!ledOpen || !c || !n) return;
    c.queue.length = 0;
    // Tela cheia: a câmera sobe à altura do painel e fica de frente, sem perspectiva. Fora dela, o painel sobe na tela para caber acima dos controles.
    const z = cinema ? plan.end + ledFill(plan, window.innerWidth / window.innerHeight) : n.z;
    const lift = Math.atan((122 / Math.max(420, window.innerHeight - 76)) * 0.6745);
    animate(c, { x: n.x, z, yaw: n.yaw, y: cinema ? ROOM.ledY : EYE, pitch: cinema ? 0 : (n.pitch ?? 0) - lift }, 0.6 + Math.hypot(n.x - c.pose.x, z - c.pose.z) * 0.14, undefined, route([c.pose.x, c.pose.z], [n.x, z], plan));
  }, [ledOpen, cinema, nodes, ledIdx, plan]);

  const close = useCallback(() => {
    stopAudio();
    leaveCinema();
    if (ctlRef.current && ctlRef.current.pose.y !== EYE) animate(ctlRef.current, { y: EYE }, 0.4);
    setSelected((s) => {
      if (s !== null) {
        const it = placed[s]?.it;
        const v = videos[s];
        if (it?.kind === "tv" && v) {
          v.muted = true;
          v.src = it.loop;
          v.play().catch(() => {});
        }
      }
      return null;
    });
    setPanel(null);
    setHoloBig(false);
  }, [placed, videos, leaveCinema]);

  const invite = led.invite;
  const select = useCallback(
    (idx: number) => {
      const c = ctlRef.current;
      if (!c || c.dragDist > 6 || busy(c)) return;
      const it = placed[idx]?.it;
      if (!it) return;
      if (it.kind === "link") {
        router.push(it.href);
        return;
      }
      if (it.kind === "plaque") return;
      stopAudio();
      setPanel(null);
      const ni = nodes.findIndex((n) => n.item === idx);
      if (it.kind === "led") {
        invite();
        setCur(ni); // o caminho até lá fica com o reenquadramento do painel
      } else if (ni >= 0) goTo(ni);
      // No celular a ficha cobre a parte de baixo: o olhar desce para o holograma subir na tela.
      if (it.kind === "holo" && compact) animate(c, { pitch: -0.5 }, 0.5);
      c.holoT0 = -1;
      setHoloBig(false);
      setSelected(idx);
    },
    [placed, nodes, goTo, router, invite, compact],
  );

  /** Clique no chão: anda até o ponto e vira de frente para a peça mais próxima. */
  const walkTo = useCallback(
    (px: number, pz: number) => {
      const c = ctlRef.current;
      if (!c || busy(c)) return;
      const b = walkBounds(plan);
      let x = Math.max(b.minX, Math.min(b.maxX, px));
      const z = Math.max(b.minZ, Math.min(b.maxZ, pz));
      // Não para dentro de vitrines, estantes ou mesas encostadas.
      for (const sp of furnitureSpots(amb, placed, plan)) {
        if (sp.x === 0) continue;
        const dx = x - sp.x;
        const dz = z - sp.z;
        if (Math.abs(dx) < 1.1 && Math.abs(dz) < 1.2) x = sp.x - Math.sign(sp.x) * 1.1;
      }
      let zz = z;
      [x, zz] = pushOut(x, zz, plan);
      const near0 = nearestPiece(x, zz, placed, plan);
      const best = near0?.p ?? null;
      const bd = near0?.d ?? Infinity;
      // Distância confortável para ver o quadro inteiro: nunca colado na parede.
      if (best && best.it.kind !== "holo" && !(best.it.kind === "art" && best.it.totem)) {
        const lack = (best.it.kind === "led" ? 4 : 2) - ((x - best.x) * best.nx + (zz - best.z) * best.nz);
        if (lack > 0) [x, zz] = pushOut(x + best.nx * lack, zz + best.nz * lack, plan);
      }
      if (best && best.it.kind === "art" && best.it.totem && bd < 1.6) {
        // Ao lado de um totem: recua até ver a peça inteira, sem atravessar o acrílico.
        const ux = (x - best.x) / (bd || 1), uz = (zz - best.z) / (bd || 1);
        x = best.x + (bd ? ux : best.nx) * 1.8;
        zz = best.z + (bd ? uz : 0) * 1.8;
        x = Math.max(b.minX, Math.min(b.maxX, x));
        zz = Math.max(b.minZ, Math.min(b.maxZ, zz));
      }
      const yaw = best ? Math.atan2(-(best.x - x), -(best.z - zz)) : c.pose.yaw;
      const ni = best ? nodes.findIndex((n) => n.item === best.idx) : -1;
      const near = nodes.reduce((m, n, i) => (Math.hypot(n.x - x, n.z - zz) < Math.hypot(nodes[m].x - x, nodes[m].z - zz) ? i : m), 0);
      setCur(ni >= 0 ? ni : near);
      const path = route([c.pose.x, c.pose.z], [x, zz], plan);
      animate(c, { x, z: zz, yaw, pitch: 0, y: EYE }, Math.min(plan.room ? 3.2 : 2, 0.5 + pathLength(path) * 0.16), undefined, path);
    },
    [placed, nodes, amb, plan],
  );

  const nextDisplay = () => {
    if (!displays.length) return;
    goTo(displays.find((i) => i > cur) ?? displays[0]);
  };

  const arrow = useCallback(
    (i: number) => {
      const c = ctlRef.current;
      if (!c || c.dragDist > 6) return;
      goTo(i);
    },
    [goTo],
  );

  const toElevator = () => {
    const c = ctlRef.current;
    if (!c || busy(c)) return;
    close();
    setCur(0);
    const path = route([c.pose.x, c.pose.z], [0, -0.3], plan);
    animate(c, { x: 0, z: -0.3, yaw: Math.PI, pitch: 0, y: EYE }, Math.min(plan.room ? 3.2 : 2.2, 0.6 + pathLength(path) * 0.08), () => setPanel("elevator"), path);
  };

  const ride = (slug: string) => {
    const c = ctlRef.current;
    if (!c) return;
    setPanel(null);
    if (slug === (floor.parent ?? floor.slug) && !floor.parent) return;
    animate(c, { doors: 1 }, 1.0);
    animate(c, { z: CAR_Z, x: 0 }, 1.4);
    animate(c, { yaw: 0 }, 0.9);
    animate(c, { doors: 0 }, 1.0);
    animate(c, { fade: 1 }, 0.5, () => {
      sessionStorage.setItem(ARRIVE_KEY, slug);
      router.push(floorHref(slug), { scroll: false });
    });
  };

  const openLed = () => {
    const c = ctlRef.current;
    if (!c) return;
    c.dragDist = 0;
    select(ledIdx);
  };

  const turn = (rad: number) => {
    const c = ctlRef.current;
    if (!c || busy(c)) return;
    animate(c, { yaw: c.pose.yaw + rad }, 0.6);
  };

  /* ---------- roda do mouse, arrastar para olhar, teclado */
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !ok) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest(".gs-panel,.gs-list")) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel.current < 700 || Math.abs(e.deltaY) < 4 || selected !== null) return;
      lastWheel.current = now;
      const next = e.deltaY > 0 ? Math.min(nodes.length - 1, cur + 1) : Math.max(0, cur - 1);
      if (next !== cur) goTo(next);
    };
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest(".gs-hud,.gs-panel,.gs-list,button,a,iframe")) return;
      down = { x: e.clientX, y: e.clientY };
      if (ctlRef.current) ctlRef.current.dragDist = 0;
    };
    const onMove = (e: PointerEvent) => {
      const c = ctlRef.current;
      if (!down || !c || busy(c)) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down = { x: e.clientX, y: e.clientY };
      c.dragDist += Math.abs(dx) + Math.abs(dy);
      c.pose.yaw += dx * 0.005;
      c.pose.pitch = Math.max(-0.55, Math.min(0.45, c.pose.pitch + dy * 0.004));
    };
    const onUp = () => {
      down = null;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [ok, cur, nodes, goTo, selected]);

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input,textarea,iframe")) return;
    if (e.key === "Escape") return cinema ? leaveCinema() : close();
    const k: Record<string, () => void> = {
      ArrowLeft: () => turn(Math.PI / 4),
      ArrowRight: () => turn(-Math.PI / 4),
      ArrowUp: () => selected === null && goTo(Math.min(nodes.length - 1, cur + 1)),
      ArrowDown: () => selected === null && goTo(Math.max(0, cur - 1)),
    };
    if (k[e.key]) {
      e.preventDefault();
      k[e.key]();
    }
  };

  useEffect(() => {
    if (ctlRef.current) ctlRef.current.holoTrue = holoTrue;
  }, [holoTrue]);
  useEffect(() => {
    if (ctlRef.current) ctlRef.current.holoBig = holoBig;
  }, [holoBig]);

  const sel = selected !== null ? placed[selected] : null;

  if (ok === false)
    return (
      <div className="gs-nogl">
        <p>Seu navegador não exibe gráficos 3D. A visita continua em lista logo abaixo.</p>
        <a href="#depois-da-visita">Ir para a visita em lista</a>
      </div>
    );

  return (
    <div ref={stageRef} className={cinema ? "gs-stage gs-cinema" : "gs-stage"} style={height ? { height } : undefined} tabIndex={0} onKeyDown={onKey} aria-label={`Galeria virtual, ${floor.name}: ${floor.title}`} role="region">
      {ok && ctl && (
        <Canvas className="gs-canvas" dpr={[1, 1.75]} camera={{ fov: 68, near: 0.05, far: 90 }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden="true">
          <World
            ctl={ctl}
            placed={placed}
            nodes={nodes}
            cur={cur}
            selected={selected}
            onSelect={select}
            onGo={arrow}
            onWalk={walkTo}
            floorSlug={floor.slug}
            floorLabel={`${floor.name} · ${floor.title}`}
            plan={plan}
            show={led.show}
            compact={compact}
            holoWork={holoWork}
            preview={preview}
            videos={videos}
            fadeRef={fadeRef}
          />
        </Canvas>
      )}
      <div ref={fadeRef} className="gs-fade" aria-hidden="true" />
      <p className="sr-only" aria-live="polite">{nodes[cur]?.label}</p>

      {!cinema && <div className="gs-hud top">
        <div className="gs-floor">
          {floor.name}
          <small>{floor.title}</small>
        </div>
        <button type="button" className="gs-btn" onClick={() => (close(), setPanel("list"))}>Visita guiada (lista)</button>
        {floor.intro && <IntroButton intro={floor.intro} onSpeak={holdMusic} />}
        {led.sound && !ledOpen && <button type="button" className="gs-btn" onClick={() => led.setMusic(false)}>Desligar música</button>}
        <button type="button" className="gs-btn" onClick={toElevator}>Elevador</button>
        <a className="gs-btn" href="#depois-da-visita">Sair da visita</a>
      </div>}

      {selected === null && panel === null && (
        <div className="gs-hud bot">
          <button type="button" className="gs-btn ic" aria-label="Parada anterior" onClick={() => goTo(Math.max(0, cur - 1))}>‹</button>
          <button type="button" className="gs-btn ic" aria-label="Próxima parada" onClick={() => goTo(Math.min(nodes.length - 1, cur + 1))}>›</button>
          <button type="button" className="gs-btn" onClick={() => turn(Math.PI)}>Olhar para trás</button>
          {ledIdx >= 0 && <button type="button" className="gs-btn" onClick={() => (stageRef.current?.focus(), openLed())}>Painel de LED</button>}
          {displays.length > 0 && (
            <button type="button" className="gs-btn" onClick={nextDisplay}>
              Displays de acrílico ({displays.indexOf(cur) >= 0 ? displays.indexOf(cur) + 1 : 0}/{displays.length})
            </button>
          )}
          <p className="gs-hint">Clique em qualquer ponto do chão para ir até lá · clique numa obra para vê-la · arraste para olhar em 360º · roda do mouse avança</p>
        </div>
      )}

      {panel === "elevator" && (
        <div className="gs-panel elev" role="dialog" aria-modal="false" aria-labelledby="gs-el-t">
          <h2 id="gs-el-t">Elevador</h2>
          <p>Escolha o andar. As portas abrem, você entra e sai no andar escolhido.</p>
          <ul>
            {floors.map((f) => (
              <li key={f.slug}>
                <button type="button" aria-current={f.slug === (floor.parent ?? floor.slug) ? "true" : undefined} onClick={() => ride(f.slug)}>
                  <b>{f.name}</b> {f.title}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="gs-x" onClick={() => setPanel(null)}>Fechar</button>
        </div>
      )}

      {panel === "list" && (
        <div className="gs-panel gs-list" role="dialog" aria-modal="false" aria-labelledby="gs-ls-t">
          <h2 id="gs-ls-t">Visita guiada · {floor.name}</h2>
          <p>Escolha uma parada. A câmera leva você até a peça.</p>
          <ol>
            {placed
              .filter((p) => p.it.kind !== "plaque")
              .map((p) => (
                <li key={p.idx}>
                  <button type="button" className="underline" onClick={() => (setPanel(null), p.it.kind === "link" ? router.push(p.it.href) : select(p.idx))}>
                    {label(p.it)}
                  </button>
                </li>
              ))}
            <li><button type="button" className="underline" onClick={toElevator}>Elevador e outros andares</button></li>
          </ol>
          <button type="button" className="gs-x" onClick={() => setPanel(null)}>Fechar</button>
        </div>
      )}

      {ledOpen && !cinema && ledItem?.kind === "led" && <LedPanel collections={ledItem.collections} led={led} onCinema={enterCinema} onClose={close} />}
      {cinema && <button type="button" className="gs-btn gs-leave" onClick={leaveCinema} autoFocus>Sair da tela cheia</button>}
      {holoOpen && holoWork && (
        <div className="gs-panel side" role="dialog" aria-modal="false" aria-labelledby="gs-p-t">
          <HoloPanel work={holoWork} count={holoCount} onNext={() => setHoloAt((i) => i + 1)} />
          <button type="button" className="gs-x" onClick={close} autoFocus>Voltar à sala</button>
        </div>
      )}
      {sel && !holoBig && !ledOpen && !holoOpen && (
        <div className="gs-panel side" role="dialog" aria-modal="false" aria-labelledby="gs-p-t">
          <ItemPanel it={sel.it} video={videos[sel.idx]} holoTrue={holoTrue} setHoloTrue={setHoloTrue} onBig={() => setHoloBig(true)} />
          <button type="button" className="gs-x" onClick={close} autoFocus>Voltar à galeria</button>
        </div>
      )}
      {sel && holoBig && (
        <div className="gs-panel mini" role="dialog" aria-modal="false" aria-labelledby="gs-p-t">
          <h2 id="gs-p-t">{"title" in sel.it ? sel.it.title : ""}</h2>
          <div className="gs-acts">
            <button type="button" onClick={() => setHoloBig(false)} autoFocus>Reduzir holograma</button>
            {sel.it.kind === "art" && (
              <button type="button" className="sec" onClick={() => setHoloTrue(!holoTrue)}>{holoTrue ? "Ver como holograma" : "Ver cores reais"}</button>
            )}
            <button type="button" className="sec" onClick={close}>Voltar à galeria</button>
          </div>
        </div>
      )}
    </div>
  );
}

function label(it: WallItem): string {
  switch (it.kind) {
    case "tv": return `Vídeo: ${it.title}`;
    case "spotify": return "Player do Spotify";
    case "album": return `Álbum: ${it.title}`;
    default: return it.title;
  }
}

/* ------------------------------------------------------------- painéis */
function ItemPanel({ it, video, holoTrue, setHoloTrue, onBig }: { it: WallItem; video?: HTMLVideoElement; holoTrue: boolean; setHoloTrue: (v: boolean) => void; onBig: () => void }) {
  if (it.kind === "art") return <ArtPanel it={it} holoTrue={holoTrue} setHoloTrue={setHoloTrue} onBig={onBig} />;
  if (it.kind === "album") return <AlbumPanel album={it} onBig={onBig} />;
  if (it.kind === "tv") return <TvPanel it={it} video={video} />;
  if (it.kind === "spotify")
    return (
      <>
        <h2 id="gs-p-t">Marcio Vitale no Spotify</h2>
        <iframe title="Player do Spotify" src={`https://open.spotify.com/embed/artist/${it.artistId}?utm_source=generator&theme=0`} height="380" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
        <div className="gs-acts">
          <a href={it.url} target="_blank" rel="noopener noreferrer">Seguir no Spotify</a>
        </div>
      </>
    );
  return <h2 id="gs-p-t">{"title" in it ? it.title : ""}</h2>;
}

function AudioDescription({ title, audio }: { title: string; audio?: string | null }) {
  return audio ? <audio controls src={audio} preload="none" aria-label={`Audiodescrição de ${title}`} /> : null;
}

function ArtPanel({ it, holoTrue, setHoloTrue, onBig }: { it: Extract<WallItem, { kind: "art" }>; holoTrue: boolean; setHoloTrue: (v: boolean) => void; onBig: () => void }) {
  return (
    <>
      <h2 id="gs-p-t">{it.title}</h2>
      {it.totem && <p className="gs-badge">Obra para apreciação · não está à venda</p>}
      {it.caption && <p className="gs-cap">{it.caption}</p>}
      {it.text && <p className="gs-text">{it.text}</p>}
      <AudioDescription title={it.title} audio={it.audio} />
      <div className="gs-seg" role="group" aria-label="Projeção">
        <button type="button" aria-pressed={!holoTrue} onClick={() => setHoloTrue(false)}>Holograma</button>
        <button type="button" aria-pressed={holoTrue} onClick={() => setHoloTrue(true)}>Cores reais</button>
      </div>
      <div className="gs-acts">
        <button type="button" onClick={onBig}>Ampliar holograma</button>
        {it.href && <Link href={it.href}>{it.linkLabel ?? "Ficha completa da obra"}</Link>}
      </div>
    </>
  );
}

/** Boas-vindas faladas do andar: toca só quando o visitante pede (sem autoplay). */
function IntroButton({ intro, onSpeak }: { intro: { url: string; voice: string }; onSpeak: (on: boolean) => void }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const toggle = () => {
    if (!ref.current) {
      ref.current = new Audio(intro.url);
      ref.current.addEventListener("ended", () => setOn(false));
    }
    const a = ref.current;
    if (on) {
      a.pause();
      setOn(false);
    } else {
      a.currentTime = 0;
      a.play().then(() => setOn(true)).catch(() => setOn(false));
    }
  };
  useEffect(() => () => ref.current?.pause(), []);
  useEffect(() => onSpeak(on), [on, onSpeak]);
  return (
    <button type="button" className="gs-btn" aria-pressed={on} onClick={toggle} title={`Voz de ${intro.voice} (ElevenLabs)`}>
      {on ? "Parar boas-vindas" : "Ouvir boas-vindas"}
    </button>
  );
}

function TvPanel({ it, video }: { it: Extract<WallItem, { kind: "tv" }>; video?: HTMLVideoElement }) {
  const [sound, setSound] = useState(false);
  const withSound = () => {
    if (!video) return;
    video.src = it.full;
    video.muted = false;
    video.loop = false;
    video.currentTime = 0;
    video.play().catch(() => {});
    setSound(true);
  };
  /** Tela cheia: o mesmo vídeo da TV vai para o modo tela cheia do navegador, com controles. */
  const fullscreen = () => {
    if (!video) return;
    if (!sound) withSound();
    const v = video as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    v.controls = true;
    v.classList.add("gs-fsvideo");
    if (!v.isConnected) document.body.appendChild(v);
    const back = () => {
      v.controls = false;
      v.classList.remove("gs-fsvideo");
      v.remove();
      // Sair do DOM pausa o vídeo: a TV continua de onde parou.
      v.play().catch(() => {});
    };
    if (v.requestFullscreen) {
      const onChange = () => {
        if (document.fullscreenElement === v) return;
        document.removeEventListener("fullscreenchange", onChange);
        back();
      };
      document.addEventListener("fullscreenchange", onChange);
      v.requestFullscreen().catch(() => {
        document.removeEventListener("fullscreenchange", onChange);
        back();
      });
    } else if (v.webkitEnterFullscreen) {
      v.addEventListener("webkitendfullscreen", back, { once: true });
      v.webkitEnterFullscreen();
    } else back();
  };
  return (
    <>
      <h2 id="gs-p-t">{it.title}</h2>
      <p>O vídeo passa na própria TV da galeria.</p>
      <div className="gs-acts">
        {!sound ? <button type="button" onClick={withSound}>Assistir com som</button> : <button type="button" onClick={() => {
          if (!video) return;
          if (video.paused) video.play().catch(() => {});
          else video.pause();
        }}>Pausar / continuar</button>}
        <button type="button" onClick={fullscreen}>Tela cheia</button>
        <Link href={it.cta.href}>{it.cta.label}</Link>
      </div>
    </>
  );
}

function AlbumPanel({ album, onBig }: { album: Extract<WallItem, { kind: "album" }>; onBig: () => void }) {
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
        <h2 id="gs-p-t">{album.title}</h2>
        <p>Espaço reservado na prévia. Cadastre o álbum em Conteúdo, tipo Música, com o link do Spotify.</p>
      </>
    );
  return (
    <>
      <h2 id="gs-p-t">{album.title}</h2>
      <div className="gs-seg" role="tablist" aria-label="Álbum">
        <button type="button" role="tab" aria-selected={tab === "ouvir"} onClick={() => setTab("ouvir")}>Ouvir</button>
        <button type="button" role="tab" aria-selected={tab === "letra"} onClick={() => setTab("letra")}>Letras</button>
      </div>
      {tab === "ouvir" ? (
        <iframe title={`Player do Spotify: ${album.title}`} src={`https://open.spotify.com/embed/album/${album.albumId}?utm_source=generator&theme=0`} height="352" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />
      ) : album.lyricsHtml ? (
        <div className="gs-lyrics prose-mv" dangerouslySetInnerHTML={{ __html: album.lyricsHtml }} />
      ) : (
        <p>As letras deste álbum ainda não foram publicadas.</p>
      )}
      <div className="gs-acts">
        <a href={ARTIST_URL} target="_blank" rel="noopener noreferrer">Seguir no Spotify</a>
        <button type="button" onClick={share}>Compartilhar</button>
        <button type="button" onClick={onBig}>Ampliar holograma</button>
        {album.href && <Link className="sec" href={album.href}>Página do álbum</Link>}
      </div>
      {shared && <p className="gs-cap" role="status">{shared}</p>}
    </>
  );
}
