import { expect, test } from "@playwright/test";

const PUBLIC = ["/", "/galeria", "/design-ilustracao", "/musica-composicao", "/autor-escritor", "/pensamentos-poesias", "/gestao-lideranca", "/nas-redes", "/eventos", "/contato", "/busca", "/sobre"];

test.describe("público", () => {
  for (const path of PUBLIC) {
    test(`abre ${path} sem erros de JS`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator("main, #conteudo").first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("obra em rascunho não é exposta", async ({ page }) => {
    await page.goto("/galeria/obras/patonauta");
    await expect(page.getByText(/não encontrad/i).first()).toBeVisible();
    const api = await page.request.get("/api/v1/artworks/patonauta");
    expect(api.status()).toBe(404);
  });

  test("sitemap não lista rascunhos", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).not.toContain("patonauta");
    expect(xml).not.toContain("/cms");
  });

  test("menu móvel abre e fecha com Esc", async ({ page, isMobile }) => {
    test.skip(!isMobile, "só mobile");
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("navigation", { name: /móvel/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("navigation", { name: /móvel/ })).toBeHidden();
  });
});

test.describe("CMS", () => {
  test("sem sessão redireciona para login", async ({ page }) => {
    await page.goto("/cms/acervo");
    await expect(page).toHaveURL(/\/cms\/login/);
  });

  test("CSV de assinantes exige autenticação", async ({ request }) => {
    const res = await request.get("/api/admin/subscribers.csv", { maxRedirects: 0 });
    expect([401, 403, 307]).toContain(res.status());
  });
});
