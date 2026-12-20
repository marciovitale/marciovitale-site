"use client";

import dynamic from "next/dynamic";
import type { Floor, FloorRef } from "@/modules/visita/types";

/** WebGL só no navegador: o servidor entrega o palco vazio e a lista acessível abaixo. */
const GalleryScene = dynamic(() => import("./GalleryScene").then((m) => m.GalleryScene), {
  ssr: false,
  loading: () => <div className="h-[calc(100svh-76px)] min-h-[420px] w-full bg-[#111]" aria-hidden="true" />,
});

export function GallerySceneLoader(props: { floor: Floor; floors: FloorRef[]; preview: boolean }) {
  return <GalleryScene {...props} />;
}
