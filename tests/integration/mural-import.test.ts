import { beforeEach, describe, expect, it, vi } from "vitest";
import { createContent, publishNow, saveDraft, transition } from "@/modules/content/service";
import { listMural } from "@/modules/mural/queries";
import { importMural, type MuralFile } from "../../scripts/import-mural";
import { resetDb } from "../fixtures/db";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const body = "primeiro verso\n  recuado\n\n[Refrão]\nsegundo verso";
const file: MuralFile = {
  source: "teste",
  authorization: "teste",
  texts: [
    { n: 1, type: "poem", title: "Um poema", body, writtenAt: "2026", album: null, trackUrl: null },
    { n: 2, type: "song", title: "Uma canção", body, writtenAt: null, album: "disco", trackUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" },
  ],
};

describe("import:mural", () => {
  beforeEach(resetDb);

  it("publica o texto literal, ligado ao álbum e à faixa, na ordem da lista", async () => {
    const album = await createContent({ type: "music", vertical: "musica-composicao", slug: "disco", title: "Disco", bodyMd: "" }, null);
    await publishNow(album.id, null);
    expect(await importMural(file)).toEqual({ created: 2, skipped: 0 });
    const items = await listMural();
    expect(items.map((i) => i.slug)).toEqual(["um-poema", "uma-cancao"]);
    expect(items[0]).toMatchObject({ bodyMd: body, writtenAt: "2026", embedUrl: null });
    expect(items[1].album?.title).toBe("Disco");
    expect(items[1].embedUrl).toContain("4uLU6hMCjMI75M1A2tKUQC");
  });

  it("rodar de novo não duplica, não desfaz edição e não republica o que saiu do ar", async () => {
    await importMural(file);
    const [poem, song] = await listMural();
    await saveDraft(poem.id, { title: "Editado", bodyMd: "novo" }, null);
    await publishNow(poem.id, null);
    await transition(song.id, "archived", null);
    expect(await importMural(file)).toEqual({ created: 0, skipped: 2 });
    expect((await listMural()).map((i) => i.title)).toEqual(["Editado"]);
  });
});
