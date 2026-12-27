import { describe, expect, it } from "vitest";
import { excerpt, firstVerse, spans, stanzas } from "@/modules/mural/text";
import { spotifyUrl } from "@/modules/music/spotify";
import { speechFromMarkdown } from "@/modules/narration/text";

describe("texto do mural", () => {
  it("mantém versos, estrofes e recuos como o autor escreveu", () => {
    expect(stanzas("  um\r\n    dois\r\n\r\n\r\n- três\r\n# quatro")).toEqual([
      [{ kind: "verse", text: "  um" }, { kind: "verse", text: "    dois" }],
      [{ kind: "verse", text: "- três" }, { kind: "verse", text: "# quatro" }],
    ]);
  });

  it("linha só com [Refrão] vira marcação, fora do resumo e da narração", () => {
    const t = "[Refrão]\nverso";
    expect(stanzas(t)[0][0]).toEqual({ kind: "mark", text: "Refrão" });
    expect(excerpt(t).stanzas).toEqual([["verso"]]);
    expect(speechFromMarkdown(t)).toBe("verso");
  });

  it("aplica só negrito e itálico; asterisco solto e HTML são literais", () => {
    expect(spans("a **b** *c* <i>")).toEqual([
      { text: "a ", style: "plain" }, { text: "b", style: "strong" }, { text: " ", style: "plain" }, { text: "c", style: "em" }, { text: " <i>", style: "plain" },
    ]);
    expect(spans("2 * 3 * 4")).toEqual([{ text: "2 * 3 * 4", style: "plain" }]);
  });

  it("texto curto aparece inteiro; longo é cortado", () => {
    expect(excerpt("a\nb\n\nc").truncated).toBe(false);
    const long = excerpt(Array.from({ length: 5 }, () => "1\n2\n3\n4").join("\n\n"));
    expect(long).toEqual({ stanzas: [["1", "2", "3", "4"], ["1", "2", "3"]], truncated: true });
  });

  it("primeiro verso serve de título", () => {
    expect(firstVerse("\n[Intro]\n  *Primeiro* verso,\nsegundo")).toBe("Primeiro verso");
    expect(firstVerse(" \n")).toBe("");
  });

  it("player só para faixa ou álbum do Spotify", () => {
    const id = "4TuntXGqj7oT4ioOAvfdqn";
    expect(spotifyUrl(`https://open.spotify.com/intl-pt/track/${id}?si=x`)?.embed).toBe(`https://open.spotify.com/embed/track/${id}`);
    expect(spotifyUrl(`https://open.spotify.com.evil.test/track/${id}`)).toBeNull();
    expect(spotifyUrl("https://youtu.be/x")).toBeNull();
  });
});
