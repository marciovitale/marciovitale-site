# ADR 0001 — Arquitetura base

**Status:** aceito (2026-12-20)

## Contexto
A spec fixa React + Node + Neon Postgres + Vercel e prefere Next.js/TypeScript. Não havia repositório prévio.

## Decisão
- Next.js 16 App Router, um único app (site público + CMS + API). Cache Components ligado: leituras públicas usam
  `"use cache"` + `cacheTag`, invalidadas por `revalidateTag` nas ações do CMS e no cron.
- Drizzle ORM com driver `pg` (Pool) para ter transações reais e `SELECT … FOR UPDATE SKIP LOCKED` (o driver HTTP do
  Neon não oferece transações interativas). Em produção usar a URL *pooled* do Neon na app e a *direct* nas migrações.
- Regras críticas também no banco: CHECKs (obra pública exige direitos liberados e status publicado), índices únicos
  parciais (uma unidade por original, um hold ativo por unidade, um certificado válido por unidade), triggers que
  impedem editar versão publicada e apagar pedidos/pagamentos.
- Outbox transacional com lease para e-mails e reconciliação; cron da Vercel chama `/api/jobs/run`.
- `src/proxy.ts` (antigo middleware) só faz checagem leve de cookie no `/cms`; autorização real é server-side em cada página/ação.

## Consequências
Monólito simples de operar. Integrações externas ficam atrás de adapters (`PaymentGateway`, e-mail, storage) testáveis sem credenciais.
