import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { addFeedLinks } from "@/modules/social/feed";
import { listNetworks } from "@/modules/social/queries";
import { resetDb } from "../fixtures/db";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const account = async (over: object = {}) =>
  (await db.insert(schema.socialAccounts).values({ provider: "instagram", handle: "@teste", url: "https://www.instagram.com/teste/", confirmed: true, isPublic: true, ...over }).returning())[0];

describe("publicações em /nas-redes", () => {
  beforeEach(resetDb);

  it("guarda na ordem colada, sem repetir, e aponta o que não reconheceu", async () => {
    const a = await account();
    const r = await addFeedLinks(a.id, "https://www.instagram.com/p/AAAAA1/\nhttps://www.instagram.com/p/AAAAA2/\nhttps://exemplo.com/x", null);
    expect(r).toMatchObject({ repeated: 0, rejected: ["https://exemplo.com/x"] });
    expect((await addFeedLinks(a.id, "https://instagram.com/p/AAAAA1/?igsh=1", null)).repeated).toBe(1);
    expect((await listNetworks())[0].posts.map((p) => p.url)).toEqual(["https://www.instagram.com/p/AAAAA1/", "https://www.instagram.com/p/AAAAA2/"]);
  });

  it("ocultas, canais não confirmados e feed desligado ficam fora do site", async () => {
    const a = await account({ showFeed: false });
    await account({ provider: "linkedin", handle: "teste", url: "https://www.linkedin.com/in/teste/", confirmed: false });
    await addFeedLinks(a.id, "https://www.instagram.com/p/AAAAA1/", null);
    await db.update(schema.socialFeedItems).set({ isPublic: false }).where(eq(schema.socialFeedItems.accountId, a.id));
    expect(await listNetworks()).toMatchObject([{ provider: "instagram", feed: null, posts: [] }]);
  });
});
