# MARCIO VITALE — Creative & Knowledge Hub

**PRD + SPEC de implementação | v1.0 | 19/12/2026 | pt-BR**

Proprietário: Marcio Vitale (ByVitale). Produto: portal autoral, galeria comercial, plataforma editorial e central de gestão de canais. Este pacote é uma especificação para construção, não uma aplicação já implantada.

## Como usar no Codex / Claude Code

1. Copie esta pasta para a raiz de um repositório novo ou para `docs/spec/` de um repositório existente. Preserve código e dados preexistentes; faça discovery antes de modificar.
2. Copie `AGENTS.md` e `CLAUDE.md` para a raiz do repositório, conciliando com instruções existentes. Não sobrescreva arquivos sem revisar.
3. Coloque os ativos originais autorizados numa pasta local privada, fora do Git, conforme `05-CONTEUDO-E-IMPORTACAO.md`. Não publique documentos brutos ou arquivos pessoais.
4. Use o prompt de kickoff em `AGENTS.md`. Execute P0, valide, depois P1 e P2.
5. Configure credenciais em Vercel/Neon e provedores conforme `03-ARQUITETURA-E-DADOS.md`, nunca no chat, no Git ou no browser.

## Índice de implementação

| Arquivo | Finalidade |
|---|---|
| `01-PRODUTO-E-UX.md` | visão, arquitetura de informação, design system, requisitos públicos e CMS |
| `02-GALERIA-E-EVENTOS.md` | inventário, curadoria, comércio, checkout Stripe, convites e campanhas |
| `03-ARQUITETURA-E-DADOS.md` | stack, contratos, schema, segurança, infraestrutura e processamento |
| `04-SOCIAL-HUB.md` | matriz de redes, integrações, calendário editorial, inbox e regras |
| `05-CONTEUDO-E-IMPORTACAO.md` | textos de lançamento, ativos conhecidos, migração, metadados e direitos |
| `06-DELIVERY-E-TESTES.md` | backlog, critérios de aceite, testes, deploy e checklist de lançamento |
| `AGENTS.md` / `CLAUDE.md` | instruções persistentes para agentes de desenvolvimento |

Também é disponibilizado um arquivo consolidado `Marcio_Vitale_Website_MASTER_SPEC.md` para leitura ou envio único. Em conflitos, prevalecem requisitos explícitos do proprietário e as regras de segurança, inventário e pagamento; registrar divergência em ADR antes de alterar a especificação.

## Decisões e premissas

- Nome de trabalho: Marcio Vitale — Creative & Knowledge Hub. ByVitale é assinatura artística, não substitui a marca pessoal em todas as verticais.
- Stack obrigatória: React JS, Node JS, PostgreSQL Neon e Vercel. Proposta técnica: Next.js (framework React), TypeScript, Drizzle, Auth.js ou alternativa aprovada, Vercel Blob, Stripe Checkout e provedor transacional de e-mail. Domínio, identidade fiscal, conta Stripe, provedor de autenticação/e-mail e perfis a conectar dependem de confirmação.
- PT-BR no lançamento, estrutura preparada para EN; BRL como moeda inicial; America/Sao_Paulo na exibição, UTC na persistência. Operação internacional e moedas adicionais somente após validação logística/fiscal.
- Site próprio é fonte de verdade. Redes sociais são canais dependentes de APIs, permissões, políticas e revisão de aplicativos. Não prometer acesso irrestrito a comentários ou DMs, publicação automática universal, nem usar scraping de sessões privadas.
- Galeria preserva obras originais e direitos autorais. Preços, técnica individual, tiragens e disponibilidade exigem validação humana. Nenhuma venda, exposição, certificação ou premiação será simulada.
- Este pacote não contém imagens binárias; os nomes dos arquivos existentes são inventariados para importação. Não reutilizar a marca AI2 como identidade deste site.

## Definição de sucesso

Uma pessoa encontra qualquer dimensão da atuação de Marcio, explora obras com qualidade editorial, lê textos, ouve músicas autorizadas, conhece livros e atuação profissional, compra uma obra disponível, confirma presença em evento e assina novidades; Marcio gerencia conteúdo, estoque, pedidos, convites e canais sociais em um único CMS com dados auditáveis.
