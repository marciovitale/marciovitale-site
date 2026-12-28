import { expect, test } from "@playwright/test";

const PUBLIC = ["/", "/galeria", "/design-ilustracao", "/musica-composicao", "/autor-escritor", "/pensamentos-poesias", "/mural", "/revista", "/gestao-lideranca", "/nas-redes", "/eventos", "/contato", "/busca", "/sobre", "/visita", "/visita/destaques", "/visita/gestao"];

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

  test("favicon.ico é uma imagem, não a página da rota /[slug]", async ({ request }) => {
    const res = await request.get("/favicon.ico");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/");
  });

  test("revista: a página não anima a altura com \"reduzir movimento\"", async ({ page }) => {
    // Se animasse, a diagramação mediria a altura antiga e cortaria o fim do texto.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/revista");
    const property = await page.evaluate(() => {
      const el = document.createElement("div");
      el.className = "mag";
      el.innerHTML = '<div class="mag-body"></div>';
      document.body.append(el);
      return getComputedStyle(el.firstElementChild!).transitionProperty;
    });
    expect(property).toBe("none");
  });

  test("home: escolher a habilidade troca o retrato, o texto e os caminhos", async ({ page }) => {
    await page.goto("/");
    const tabs = page.getByRole("tablist", { name: "Habilidades" });
    await expect(page.getByRole("img", { name: /guitarra vermelha/ })).toBeVisible();
    await tabs.getByRole("tab", { name: "Gestão e Tecnologia" }).click();
    await expect(page.getByRole("img", { name: /terno preto/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /guitarra vermelha/ })).toBeHidden();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.getByRole("tab", { name: "Letras e Poesias" })).toBeFocused();
    await expect(page.getByRole("tabpanel", { name: "Letras e Poesias" }).getByRole("link", { name: "Abrir o mural" })).toHaveAttribute("href", "/mural");
  });

  test("galeria virtual: a abertura da home e o menu levam aos pavimentos", async ({ page, isMobile }) => {
    await page.goto("/");
    if (isMobile) await page.getByRole("button", { name: "Menu" }).click();
    const nav = page.getByRole("navigation", { name: isMobile ? "Principal (móvel)" : "Principal", exact: true });
    await expect(nav.getByRole("link", { name: "Galeria virtual", exact: true })).toHaveAttribute("href", "/visita");
    if (isMobile) await page.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("link", { name: "Entrar na galeria virtual" }).click();
    await expect(page).toHaveURL(/\/visita$/);
    await expect(page.getByRole("region", { name: /^Galeria virtual, Térreo/ })).toBeVisible();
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

  test("galeria virtual: painel de LED abre com escolha de coleção, música e tela cheia", async ({ page }) => {
    await page.goto("/visita/destaques");
    await page.getByRole("button", { name: "Painel de LED" }).click();
    const panel = page.getByRole("dialog", { name: "Painel de LED" });
    await expect(panel).toBeVisible();
    await panel.getByLabel("Efeito").selectOption({ label: "Espiral infinita" });
    await expect(panel.getByLabel("Efeito")).toHaveValue("5");
    if (await panel.getByRole("button", { name: "Ligar música", exact: true }).count()) await panel.getByRole("button", { name: "Ligar música", exact: true }).click();
    await panel.getByRole("button", { name: /Próxima música/ }).click();
    await expect(panel.getByRole("button", { name: /2\/4/ })).toBeVisible();
    await panel.getByRole("button", { name: "Pausar" }).click();
    await expect(panel.getByRole("button", { name: "Continuar" })).toBeVisible();
    await panel.getByRole("button", { name: "Tela cheia" }).click();
    await page.getByRole("button", { name: "Sair da tela cheia" }).click();
    await panel.getByRole("button", { name: "Voltar à sala" }).click();
    await expect(panel).toHaveCount(0);
    const api = await page.request.get("/api/v1/gallery/led?collection=nao-existe");
    expect(api.status()).toBe(200);
    expect((await api.json()).data).toEqual([]);
  });

  test("galeria virtual: TVs do 4º pavimento entram na visita guiada", async ({ page }) => {
    await page.goto("/visita/gestao");
    await page.getByRole("button", { name: "Visita guiada (lista)" }).click();
    await expect(page.getByRole("dialog", { name: /Visita guiada/ }).getByRole("button", { name: /Vídeo: AI2 Prospect Hunter/ }).first()).toBeVisible();
  });
});

test("fundo animado: reage ao mouse e para quando a pessoa pede", async ({ page, isMobile }) => {
  test.skip(isMobile, "no celular não há cursor");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const ambient = page.locator(".ambient");
  const mx = () => ambient.evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--mx")));
  // O cursor anda mais de uma vez: o primeiro movimento pode vir antes de a página ficar interativa.
  let step = 0;
  await expect.poll(async () => { await page.mouse.move(1000 + (step++ % 5), 300); return mx(); }).toBeGreaterThan(0.1);

  await page.getByRole("button", { name: "Pausar animação do fundo" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  await page.mouse.move(100, 300);
  expect(await mx()).toBe(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Ativar animação do fundo" })).toBeVisible();
});
