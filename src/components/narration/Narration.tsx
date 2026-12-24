import { Suspense } from "react";
import { getNarrationUrl } from "@/modules/narration/queries";
import { NarrationPlayer } from "./NarrationPlayer";

type Props = { text: string; label?: string; tone?: "light" | "dark" };

async function WithAudio({ text, label, tone }: Props) {
  const n = await getNarrationUrl(text);
  return <NarrationPlayer audioUrl={n?.url} label={label} tone={tone} />;
}

/** Narração gravada de um texto do site. Enquanto não houver áudio, o botão não aparece. */
export function Narration(props: Props) {
  if (!props.text.trim()) return null;
  return (
    <Suspense fallback={null}>
      <WithAudio {...props} />
    </Suspense>
  );
}
