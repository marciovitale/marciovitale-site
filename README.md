# Marcio Vitale — Creative & Knowledge Hub

Portal pessoal, editorial, galeria comercial e Social Hub de Marcio Vitale (pt-BR).
Especificação completa em [`docs/spec/`](docs/spec/). Estado real da implementação em [`STATUS.md`](STATUS.md).

**Stack:** Next.js 16 (App Router, Cache Components) + TypeScript · Drizzle ORM · Postgres (Neon em produção) ·
Vercel (hospedagem, Cron, Blob) · Stripe Checkout (somente modo teste) · Vitest + Playwright.

## Venda desligada por padrão

**Venda só com autorização expressa do Marcio Vitale.** Nenhuma obra, coleção, edição, livro ou catálogo pode ser posto à venda, ganhar preço público ou opção de compra sem autorização expressa dele. A estrutura comercial (SKUs, preços, checkout, oferta de coleção completa) pode existir no código e no banco, mas fica desligada por padrão: SKU com `saleApproved=false` e `inquiryOnly=true`, flag `commerce.checkout` desligada. No painel, só o papel OWNER aprova venda ou liga flags `commerce.*`. Agentes nunca ligam venda, preço público ou checkout por conta própria, nem por SQL. Ver `docs/adr/0006-venda-somente-com-autorizacao.md`.

## Rodar localmente

Pré-requisitos: Node 22, pnpm 10, Postgres 16 local (ou um branch Neon de dev). Para importar PDFs: poppler-utils
(`pdfinfo`, `pdftoppm`, `pdfdetach`) — no Mac: `brew install poppler`.

```bash
pnpm install
cp .env.example .env          # preencha DATABASE_URL, AUTH_SECRET, TOKEN_ENCRYPTION_KEY
pnpm db:migrate               # aplica drizzle/migrations
pnpm seed                     # textos-base, coleções e obras como RASCUNHO (nada público)
pnpm owner:create -- --email voce@dominio.com --name "Marcio Vitale"
pnpm dev                      # http://localhost:3000  ·  CMS em /cms (MFA obrigatório no 1º login)
```

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm test` | unitários + integração (Postgres real em `mvhub_test`, inclui 100 compras concorrentes do mesmo 1/1) |
| `pnpm test:e2e` | smoke Playwright desktop + mobile contra `pnpm start` (`CHROME_PATH` opcional) |
| `pnpm lint` / `pnpm typecheck` / `pnpm build` | qualidade e build de produção |
| `pnpm db:generate` | gera migration a partir de `src/lib/db/schema.ts` |
| `pnpm import:art` | importação do acervo em **dry-run** a partir de `private-import/` (ver abaixo) |

## Importar o acervo

1. Coloque os arquivos em `private-import/` (fica fora do Git): `Série_Geometria_Caótica_…pdf`, `Abstrato-Absurdo.pdf`, `image(2).webp`, etc.
2. `pnpm import:art` → gera em `private-import/manifests/` o manifest JSON+CSV e um contact sheet HTML local. Nada vai ao banco.
3. Revise. Depois `pnpm import:art -- --commit <run-id>` cria assets **privados** e obras candidatas em **rascunho**
   (idempotente: rodar de novo não duplica). Títulos curatoriais das 13 páginas selecionadas entram como propostos.
4. Publicação, preço, SKU e certificado são passos humanos no CMS.

## Estrutura

```
src/app/(public)   páginas públicas (home, 6 verticais, galeria, eventos, loja, busca, newsletter…)
src/app/cms        CMS com RBAC + MFA
src/app/api        API v1, webhook Stripe, cron de jobs, exports CSV
src/modules        domínio: content, art, commerce, events, audience, social, search, jobs
src/lib            db, auth, crypto, config, storage, e-mail, markdown, segurança HTTP
drizzle/migrations migrations versionadas (inclui triggers de imutabilidade e anti-delete financeiro)
scripts            migrate, seed, create-owner, import-art
docs               spec, ADRs, deploy, runbook
```

Regras do projeto para agentes: [`AGENTS.md`](AGENTS.md) / [`CLAUDE.md`](CLAUDE.md).
