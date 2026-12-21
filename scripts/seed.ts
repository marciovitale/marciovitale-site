/**
 * Seed idempotente com os textos-base do 05-CONTEUDO-E-IMPORTACAO.
 * Tudo entra como RASCUNHO / NÃO PÚBLICO. Nada recebe preço, SKU ou certificado.
 * Uso: pnpm seed
 */
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { createContent } from "@/modules/content/service";

const SOBRE = `Nascido em São Paulo, capital, no tradicional bairro italiano da Mooca, Marcio Vitale iniciou sua relação com o desenho aos oito anos, quando descobriu nos lápis de cor e no papel uma maneira particular de expressar sua criatividade. A partir da observação do cotidiano e da experimentação gráfica, desenvolveu uma prática que transita entre a abstração, a geometria intuitiva, o humor e o absurdo.

Artista independente, ilustrador, desenhista, compositor e guitarrista, utiliza tanto o iPad quanto canetas de nanquim preto e marcadores coloridos. Geometria Caótica e Abstrato-Absurdo representam vertentes de sua produção artística, nas quais formas, cores, conexões e narrativas improváveis podem coexistir. Sua atuação em design, facilitação visual, gestão, produto e liderança amplia o repertório de uma prática multidisciplinar.

Autor do projeto ORQESTRA e cofundador e CPTO da AI2 Company, Marcio também se dedica à escrita, ao pensamento crítico e à reflexão sobre organizações, tecnologia e criatividade.`;

const PRATICA = `Minha prática nasce da vontade de criar. Trabalho com desenho digital no iPad e com técnicas manuais, explorando o nanquim preto, os marcadores coloridos e o papel. Nem sempre parto de um conceito definido: uma linha desencadeia outra, uma forma estabelece uma conexão e, aos poucos, a composição encontra sua própria organização.

Esferas, circuitos, conduítes, formas geométricas e organismos imaginários constituem parte do meu vocabulário. A geometria e o caos, a abstração e a figuração, a ironia e o absurdo convivem sem que cada elemento precise carregar um significado explícito. Como músico, encontro afinidades entre a criação visual e a música: ritmo, pausa, repetição, contraste e improvisação.

**Zero por cento de compromisso com a perfeição.**`;

const PAGES = [
  {
    slug: "sobre",
    title: "Sobre",
    bodyMd: SOBRE,
    meta: { reviewNote: "Confirmar cargos atuais, direitos de logos e datas antes da publicação." },
  },
  { slug: "pratica-artistica", title: "Prática artística", bodyMd: PRATICA, meta: {} },
];

const COLLECTIONS = [
  {
    code: "MV-GC",
    slug: "geometria-caotica",
    title: "Geometria Caótica",
    summary: "Entre a precisão da geometria e a liberdade do gesto.",
    bodyMd:
      "Entre a precisão da geometria e a liberdade do gesto, linhas, cores e formas estabelecem relações inesperadas. Circuitos imaginários, estruturas modulares e arquiteturas improváveis compõem uma linguagem visual em que ordem e caos podem coexistir.",
    curatorialNote:
      "Abstração Geométrica Lúdico-Sistêmica é uma leitura curatorial proposta, não um movimento histórico reconhecido. Preservar a distinção entre interpretação e intenção declarada.",
    sort: 1,
  },
  {
    code: "MV-AA",
    slug: "abstrato-absurdo",
    title: "Abstrato-Absurdo",
    summary: "Gestualidade, formas orgânicas, humor e combinações improváveis.",
    bodyMd:
      "Campo de experimentação visual que aproxima gestualidade, formas orgânicas, humor, abstração e combinações improváveis.",
    curatorialNote:
      "Curadoria preliminar. Verificar individualmente técnica, data, título e disponibilidade antes de publicar. Não declarar evolução cronológica sem datas confirmadas.",
    sort: 2,
  },
];

type Fact = { field: string; value: string; evidence: "informed_by_artist" | "unknown" };

const ARTWORKS: Array<{
  inventoryCode: string;
  slug: string;
  originalTitle: string | null;
  provisionalTitle: string | null;
  creationDate: string;
  creationPrecision: string;
  creationYear: number;
  narrativeShort: string | null;
  facts: Fact[];
}> = [
  {
    inventoryCode: "MV-2026-0001",
    slug: "patonauta",
    originalTitle: "Patonauta",
    provisionalTitle: null,
    creationDate: "fim de novembro/início de dezembro de 2026",
    creationPrecision: "approximate",
    creationYear: 2026,
    narrativeShort:
      "Um pato deixa um planeta sufocado pela tecnologia; ironia em torno da migração. (Narrativa autoral declarada.)",
    facts: [
      { field: "condition", value: "Perfeita, declarada pelo autor; não inspecionada fisicamente", evidence: "informed_by_artist" },
      { field: "certificate", value: "Sem COA emitido", evidence: "informed_by_artist" },
      { field: "price", value: "Sem preço confirmado", evidence: "unknown" },
    ],
  },
  {
    inventoryCode: "MV-2026-0002",
    slug: "sem-titulo-2026",
    originalTitle: null,
    provisionalTitle: "Sem título (2026)",
    creationDate: "2026-12-19",
    creationPrecision: "day",
    creationYear: 2026,
    narrativeShort: "Criação espontânea, sem simbologia pretendida (declarado pelo autor).",
    facts: [
      { field: "condition", value: "Perfeita, declarada pelo autor", evidence: "informed_by_artist" },
      { field: "custody", value: "Sob guarda do artista", evidence: "informed_by_artist" },
      { field: "certificate", value: "Não há certificado", evidence: "informed_by_artist" },
      { field: "series", value: "Afinidade estética com Geometria Caótica; pertencimento formal não confirmado", evidence: "informed_by_artist" },
      { field: "price", value: "Destinada à comercialização; preço a definir", evidence: "unknown" },
    ],
  },
];

// Perfis conhecidos: entram NÃO confirmados e NÃO públicos até o autor validar a URL.
const SOCIAL = [
  { provider: "instagram", handle: "@marciovitale", url: "https://www.instagram.com/marciovitale/", sort: 1 },
  { provider: "linkedin", handle: "marciovitale", url: "https://www.linkedin.com/in/marciovitale/", sort: 2 },
  { provider: "substack", handle: "[IA]GORA?", url: "", sort: 3 },
  { provider: "spotify", handle: "Marcio Vitale", url: "", sort: 4 },
];

const SEED_KEY = "seed.version";
const SEED_VERSION = 1;

async function main() {
  // Roda uma vez por banco: depois disso, o que o autor apagar ou editar no CMS não volta no próximo deploy.
  const done = await db.select().from(schema.siteSettings).where(eq(schema.siteSettings.key, SEED_KEY));
  if (done[0] && !process.argv.includes("--force")) {
    console.log(`seed já aplicado (versão ${JSON.stringify(done[0].value)}); nada a fazer. Use --force para reaplicar.`);
    return;
  }
  for (const p of PAGES) {
    const found = await db
      .select({ id: schema.contents.id })
      .from(schema.contents)
      .where(and(eq(schema.contents.type, "page"), eq(schema.contents.slug, p.slug)));
    if (found[0]) {
      console.log(`página ${p.slug}: já existe (mantida)`);
      continue;
    }
    await createContent({ type: "page", vertical: "geral", ...p }, null);
    console.log(`página ${p.slug}: rascunho criado`);
  }

  for (const c of COLLECTIONS) {
    const r = await db.insert(schema.collections).values({ ...c, isPublic: false }).onConflictDoNothing().returning();
    console.log(`coleção ${c.slug}: ${r.length ? "criada (privada)" : "já existe (mantida)"}`);
  }

  for (const a of ARTWORKS) {
    const { facts, ...rest } = a;
    const r = await db
      .insert(schema.artworks)
      .values({
        ...rest,
        medium: "Desenho manual em nanquim preto",
        support: "Papel Opaline",
        grammage: "180 g/m²",
        widthMm: 297,
        heightMm: 210,
        signature: "Assinatura na frente",
        verso: "Branco",
        status: "draft",
        isPublic: false,
        rightsStatus: "pending",
        importSource: "seed:05-CONTEUDO-E-IMPORTACAO",
      })
      .onConflictDoNothing()
      .returning();
    if (!r[0]) {
      console.log(`obra ${a.slug}: já existe (mantida)`);
      continue;
    }
    const base: Fact[] = [
      { field: "title", value: a.originalTitle ?? a.provisionalTitle ?? "", evidence: "informed_by_artist" },
      { field: "creation_date", value: a.creationDate, evidence: "informed_by_artist" },
      { field: "medium", value: "Nanquim preto, desenho manual", evidence: "informed_by_artist" },
      { field: "support", value: "Opaline 180 g/m², A4 horizontal 297 × 210 mm", evidence: "informed_by_artist" },
      { field: "edition", value: "Original único (1/1)", evidence: "informed_by_artist" },
    ];
    await db.insert(schema.artworkFacts).values(
      [...base, ...facts].map((f) => ({
        artworkId: r[0].id,
        field: f.field,
        value: f.value,
        source: "Declaração do autor (spec 05)",
        evidenceStatus: f.evidence,
      })),
    );
    console.log(`obra ${a.slug}: rascunho criado (privada, sem preço, sem COA)`);
  }

  for (const s of SOCIAL) {
    const r = await db
      .insert(schema.socialAccounts)
      .values({ ...s, status: "manual", confirmed: false, isPublic: false })
      .onConflictDoNothing()
      .returning();
    console.log(`perfil ${s.provider}: ${r.length ? "cadastrado (não confirmado)" : "já existe"}`);
  }

  await db
    .insert(schema.featureFlags)
    .values({ key: "commerce.checkout", enabled: false, description: "Liga o checkout Stripe (modo teste)." })
    .onConflictDoNothing();
  console.log("flag commerce.checkout: desligada por padrão");

  await db
    .insert(schema.siteSettings)
    .values({ key: SEED_KEY, value: SEED_VERSION })
    .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value: SEED_VERSION } });
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
