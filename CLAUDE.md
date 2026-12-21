# CLAUDE.md

Leia `AGENTS.md` e o PRD/SPEC modular (`01-PRODUTO-E-UX.md` até `06-DELIVERY-E-TESTES.md`, em `docs/spec/`). O documento `README.md` define decisões, escopo e ordem de implantação. Use o kickoff de AGENTS.md; siga as mesmas regras de segurança, direitos autorais, inventário 1/1, Stripe, APIs oficiais e testes. Em projeto existente, preserve arquitetura e dados até concluir discovery e ADR. Não execute ações live sem aprovação. Registre estado real de implementação e pendências.

## Regra comercial (decisão do proprietário, 2026-12-21)

**Venda só com autorização expressa do Marcio Vitale.** Nenhuma obra, coleção, edição, livro ou catálogo pode ser posto à venda, ganhar preço público ou opção de compra sem autorização expressa dele. A estrutura comercial (SKUs, preços, checkout, oferta de coleção completa) pode existir no código e no banco, mas fica desligada por padrão: SKU com `saleApproved=false` e `inquiryOnly=true`, flag `commerce.checkout` desligada. No painel, só o papel OWNER aprova venda ou liga flags `commerce.*`. Agentes nunca ligam venda, preço público ou checkout por conta própria, nem por SQL. Ver `docs/adr/0006-venda-somente-com-autorizacao.md`.
