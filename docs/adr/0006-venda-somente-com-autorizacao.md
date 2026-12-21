# ADR 0006 — Venda somente com autorização expressa do proprietário

- Status: aceita
- Data: 2026-12-21
- Decisão de: Marcio Vitale (proprietário)

## Contexto

O acervo e as coleções foram publicados como conteúdo (galeria, páginas, busca) antes de haver preços, medidas e condições validados. O site já tem estrutura comercial: SKUs por obra, preços, checkout Stripe (test mode) e, desde o PR #3, `skus.collection_id` para oferta da coleção completa ou do catálogo/livro de uma coleção.

## Decisão

1. Nenhuma obra, coleção, edição, livro ou catálogo é posto à venda, ganha preço público ou opção de compra sem autorização expressa do Marcio Vitale.
2. A estrutura comercial pode existir, mas fica desligada por padrão:
   - SKU nasce com `active` conforme o caso, `saleApproved=false` e `inquiryOnly=true`.
   - Preço só aparece publicamente com SKU ativo, `saleApproved=true`, preço ativo e unidade disponível (`deriveAvailability`).
   - Checkout depende da flag `commerce.checkout`, desligada por padrão no seed.
3. No painel, só o papel OWNER pode marcar "Venda aprovada" num SKU ou ligar qualquer flag `commerce.*` (verificado no servidor, em `saleFlagsAction` e `flagAction`).
4. Agentes (Claude e outros) nunca ligam venda, preço público, checkout ou ofertas por conta própria, nem por SQL direto no banco. Publicar uma obra como conteúdo não é autorização de venda.

## Consequências

- Obras e coleções podem ficar públicas para apreciação sem risco de venda acidental.
- Ligar a venda é um passo explícito e auditado (`audit_logs`: `sku.flags`, `flag.set`).
