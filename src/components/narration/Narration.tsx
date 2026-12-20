import { Suspense } from "react";
import { getNarrationUrl } from "@/modules/narration/queries";
import { NarrationPlayer } from "./NarrationPlayer";

async function WithAudio({ text, label, tone }: { text: string; label?: string; tone?: "light" | "dark" }) {
  const n = await getNarrationUrl(text);
  return <NarrationPlayer text={text} audioUrl={n?.url} label={label} tone={tone} />;
}

/** Narração de um texto do site: áudio gerado quando houver, voz do navegador enquanto isso. */
export function Narration({ text, label, tone }: { text: string; label?: string; tone?: "light" | "dark" }) {
  if (!text.trim()) return null;
  return (
    <Suspense fallback={<NarrationPlayer text={text} label={label} tone={tone} />}>
      <WithAudio text={text} label={label} tone={tone} />
    </Suspense>
  );
}
