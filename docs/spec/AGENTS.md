# AGENTS.md — Marcio Vitale Creative & Knowledge Hub

## Missão

Construir o portal pessoal, editorial, galeria comercial e Social Hub de Marcio Vitale, com React JS + Node JS + Neon Postgres + Vercel. Ler `README.md` e todos os arquivos `01`–`06` em `docs/spec/` (ou na pasta deste pacote). O master consolidado é alternativa, não duplicar implementação.

## Regras obrigatórias

- Discovery do repositório e ADR antes de decisões estruturais. Preserve o que já funciona. Next.js + TypeScript é proposta preferencial, não autorização para reescrever projeto existente sem análise.
- Implementar por fatias verticais testáveis em ordem P0, P1, P2. Não deixar botões fictícios; estados vazios e manual_required são funcionalidades válidas. Documentar o que está implementado, testado e bloqueado.
- Não expor segredos, PII, arquivo mestre de obra, draft, inventário privado ou tokens; RBAC server-side, migrations versionadas, validação de entrada e logs redigidos.
- Original 1/1 nunca vendido duas vezes; transações Postgres, constraints, webhooks Stripe verificados, idempotência e reconciliação. Não confirmar pagamento pela URL de retorno. Não executar estorno, checkout real, publicação externa ou disparo sem autorização pertinente.
- APIs sociais somente oficiais, por conta e capability, com OAuth/review e consentimento. Sem scraping de sessões privadas e sem afirmar publicação/integração inexistente. Timeout ambíguo exige reconciliação antes de retry.
- Importar ativos reais por manifest, revisão e checksum; sem imagens inventadas, sem substituir assinatura, sem presumir data, técnica, preço, disponibilidade ou direitos. Não publicar arquivo privado automaticamente.
- Acessibilidade, contraste, responsividade, legibilidade e testes. Documentar versões, dependências, feature flags, operação e rollback. Usar `.env.example` sem valores secretos.
- Registrar decisões não previstas em `docs/adr/`; se falta credencial, construir adapter testável e registrar bloqueio, sem simular sucesso live.

## Prompt de kickoff (copiar para Codex / Claude Code)

> Atue como arquiteto de software, product designer e engenheiro full-stack responsável pela construção do Marcio Vitale Creative & Knowledge Hub. Leia integralmente este AGENTS.md e o PRD/SPEC modular (`01` a `06`). Inspecione o repositório existente, identifique arquivos e ativos disponíveis, registre a arquitetura escolhida e apresente um plano de implementação por gates com critérios de aceite. Em seguida implemente P0 em fatias verticais: foundation, autenticação/RBAC, design system e seis verticais, CMS e mídia, importação do acervo, galeria e flipbook/explode, comércio Stripe em test mode, eventos/convites/RSVP, Social Hub manual, newsletter e SEO. Use Vercel, Neon Postgres, React e Node; prefira Next.js/TypeScript se compatível com o repositório. Não invente conteúdo ou credenciais. Construa migrations, fixtures explícitas, testes unitários/integração/E2E, `.env.example`, documentação de deploy e runbook. Antes de cada gate, execute os testes e registre resultados reais; corrija falhas. Preserve o funcionamento de P0 ao iniciar P1. Não ative live payments, publique em redes ou dispare mensagens reais sem aprovação. Para informações ausentes, registre pendências e continue com defaults seguros e feature flags. Entregue no repositório código funcional, migrations e documentação, não apenas um mockup ou plano.
