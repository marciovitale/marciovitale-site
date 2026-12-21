# AGENTS.md — Marcio Vitale Creative & Knowledge Hub

## Missão

Construir o portal pessoal, editorial, galeria comercial e Social Hub de Marcio Vitale, com React JS + Node JS + Neon Postgres + Vercel. Ler `README.md` e todos os arquivos `01`–`06` em `docs/spec/` (ou na pasta deste pacote). O master consolidado é alternativa, não duplicar implementação.

## Regras obrigatórias

- Discovery do repositório e ADR antes de decisões estruturais. Preserve o que já funciona. Next.js + TypeScript é proposta preferencial, não autorização para reescrever projeto existente sem análise.
- Implementar por fatias verticais testáveis em ordem P0, P1, P2. Não deixar botões fictícios; estados vazios e manual_required são funcionalidades válidas. Documentar o que está implementado, testado e bloqueado.
- Não expor segredos, PII, arquivo mestre de obra, draft, inventário privado ou tokens; RBAC server-side, migrations versionadas, validação de entrada e logs redigidos.
- Original 1/1 nunca vendido duas vezes; transações Postgres, constraints, webhooks Stripe verificados, idempotência e reconciliação. Não confirmar pagamento pela URL de retorno. Não executar estorno, checkout real, publicação externa ou disparo sem autorização pertinente.
- **Venda só com autorização expressa do Marcio Vitale.** Nenhuma obra, coleção, edição, livro ou catálogo pode ser posto à venda, ganhar preço público ou opção de compra sem autorização expressa dele. A estrutura comercial (SKUs, preços, checkout, oferta de coleção completa) pode existir no código e no banco, mas fica desligada por padrão: SKU com `saleApproved=false` e `inquiryOnly=true`, flag `commerce.checkout` desligada. No painel, só o papel OWNER aprova venda ou liga flags `commerce.*`. Agentes nunca ligam venda, preço público ou checkout por conta própria, nem por SQL. Ver `docs/adr/0006-venda-somente-com-autorizacao.md`.
- APIs sociais somente oficiais, por conta e capability, com OAuth/review e consentimento. Sem scraping de sessões privadas e sem afirmar publicação/integração inexistente. Timeout ambíguo exige reconciliação antes de retry.
- Importar ativos reais por manifest, revisão e checksum; sem imagens inventadas, sem substituir assinatura, sem presumir data, técnica, preço, disponibilidade ou direitos. Não publicar arquivo privado automaticamente.
- Acessibilidade, contraste, responsividade, legibilidade e testes. Documentar versões, dependências, feature flags, operação e rollback. Usar `.env.example` sem valores secretos.
- Registrar decisões não previstas em `docs/adr/`; se falta credencial, construir adapter testável e registrar bloqueio, sem simular sucesso live.

## Prompt de kickoff (copiar para Codex / Claude Code)

> Atue como arquiteto de software, product designer e engenheiro full-stack responsável pela construção do Marcio Vitale Creative & Knowledge Hub. Leia integralmente este AGENTS.md e o PRD/SPEC modular (`01` a `06`). Inspecione o repositório existente, identifique arquivos e ativos disponíveis, registre a arquitetura escolhida e apresente um plano de implementação por gates com critérios de aceite. Em seguida implemente P0 em fatias verticais: foundation, autenticação/RBAC, design system e seis verticais, CMS e mídia, importação do acervo, galeria e flipbook/explode, comércio Stripe em test mode, eventos/convites/RSVP, Social Hub manual, newsletter e SEO. Use Vercel, Neon Postgres, React e Node; prefira Next.js/TypeScript se compatível com o repositório. Não invente conteúdo ou credenciais. Construa migrations, fixtures explícitas, testes unitários/integração/E2E, `.env.example`, documentação de deploy e runbook. Antes de cada gate, execute os testes e registre resultados reais; corrija falhas. Preserve o funcionamento de P0 ao iniciar P1. Não ative live payments, publique em redes ou dispare mensagens reais sem aprovação. Para informações ausentes, registre pendências e continue com defaults seguros e feature flags. Entregue no repositório código funcional, migrations e documentação, não apenas um mockup ou plano.

## Notas deste repositório

- Estado real: `STATUS.md`. Decisões: `docs/adr/`. Operação: `docs/runbook.md`.
- Comandos: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm db:migrate`, `pnpm seed`, `pnpm import:art`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
