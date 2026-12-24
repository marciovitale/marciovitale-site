import { describe, expect, it } from "vitest";
import { failureReason } from "@/modules/narration/elevenlabs";
import { artworkNarrationText, contentNarrationText, narrationLocator, speechFromMarkdown, summaryIsRepeated } from "@/modules/narration/text";
import { LONG_TEXT_CHARS, NARRATION_VOICES, narrationVoice } from "@/modules/narration/voices";

const body = "Minha prática nasce da vontade de criar.\r\n\r\n**Zero por cento de compromisso com a perfeição.**";

describe("narração", () => {
  it("converte markdown em texto falado, sem marcação", () => {
    const t = speechFromMarkdown("## Título\n\nTexto com **negrito**, [link](https://x.y) e &.\n\n![img](https://a.b/c.png)");
    expect(t).toBe("Título\n\nTexto com negrito, link e &.");
  });

  it("não repete o resumo quando ele é o começo do texto", () => {
    expect(summaryIsRepeated("Minha prática nasce da vontade de criar.", body)).toBe(true);
    expect(summaryIsRepeated("Um resumo diferente.", body)).toBe(false);
    const t = contentNarrationText({ title: "Prática artística", summary: "Minha prática nasce", bodyMd: body });
    expect(t).toBe("Prática artística.\n\nMinha prática nasce da vontade de criar.\n\nZero por cento de compromisso com a perfeição.");
  });

  it("mesmo texto gera o mesmo marcador; texto alterado gera outro", () => {
    expect(narrationLocator("abc")).toBe(narrationLocator("abc"));
    expect(narrationLocator("abc")).not.toBe(narrationLocator("abd"));
    expect(narrationLocator("abc")).toMatch(/^narration:[0-9a-f]{64}$/);
  });

  it("textos longos vão para a Christine", () => {
    expect(narrationVoice("curto").id).toBe(NARRATION_VOICES.carla.id);
    expect(narrationVoice("x".repeat(LONG_TEXT_CHARS + 1)).id).toBe(NARRATION_VOICES.christine.id);
    expect(narrationVoice("x", "forced").id).toBe("forced");
  });

  it("obra: anuncia a leitura curatorial, lê os dois textos e não soletra o código de inventário", () => {
    expect(artworkNarrationText({ title: "Sem título (MV-GC-P01)", narrativeShort: "Curto.", narrativeLong: "Longo." })).toBe("Sem título. Leitura curatorial.\n\nCurto.\n\nLongo.");
    expect(artworkNarrationText({ title: "Combustão", narrativeShort: null, narrativeLong: " " })).toBeNull();
  });

  it("cota esgotada (401 da ElevenLabs) não é confundida com chave recusada", () => {
    expect(failureReason({ status: 401, detail: '{"detail":{"code":"quota_exceeded"}}' })).toMatch(/créditos/);
    expect(failureReason({ status: 401, detail: "invalid_api_key" })).toMatch(/chave/);
  });
});
