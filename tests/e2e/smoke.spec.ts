import { expect, test } from "@playwright/test";

const PUBLIC = ["/", "/galeria", "/design-ilustracao", "/musica-composicao", "/autor-escritor", "/pensamentos-poesias", "/gestao-lideranca", "/nas-redes", "/eventos", "/contato", "/busca", "/sobre", "/visita", "/visita/destaques", "/visita/gestao"];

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

  test("galeria virtual: palco fixo, visita guiada e elevador", async ({ page }) => {
    await page.goto("/visita/destaques");
    const stage = page.getByRole("region", { name: /^Galeria virtual, 1º pavimento: Obras em destaque/ });
    await expect(stage).toBeVisible();
    await expect(stage.locator("canvas")).toBeVisible();
    await stage.focus();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("button", { name: "Visita guiada (lista)" }).click();
    const list = page.getByRole("dialog", { name: /Visita guiada/ });
    await expect(list).toBeVisible();
    await list.getByRole("button", { name: "Fechar" }).click();
    await expect(list).toHaveCount(0);
    await page.getByRole("button", { name: "Elevador", exact: true }).click();
    const elev = page.getByRole("dialog", { name: "Elevador" });
    await expect(elev.getByRole("button", { name: /4º pavimento/ })).toBeVisible({ timeout: 8000 });
    await expect(page.getByRole("navigation", { name: "Pavimentos da galeria" }).getByRole("link", { name: /4º pavimento/ })).toHaveAttribute("href", "/visita/gestao");
  });

  test("galeria virtual: TVs do 4º pavimento entram na visita guiada", async ({ page }) => {
    await page.goto("/visita/gestao");
    await page.getByRole("button", { name: "Visita guiada (lista)" }).click();
    await expect(page.getByRole("dialog", { name: /Visita guiada/ }).getByRole("button", { name: /Vídeo: AI2 Prospect Hunter/ }).first()).toBeVisible();
  });
});
