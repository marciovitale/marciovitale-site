import type { Persona } from "@/modules/content/personas";

export function PersonaPortrait({ persona, hidden = false, priority = false }: { persona: Persona; hidden?: boolean; priority?: boolean }) {
  const { src, width, height, alt } = persona.portrait;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={width} height={height} alt={alt} aria-hidden={hidden || undefined} data-look={persona.key} fetchPriority={priority ? "high" : undefined} className="persona-portrait" data-on={!hidden} />
  );
}
