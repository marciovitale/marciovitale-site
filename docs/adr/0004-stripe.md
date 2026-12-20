# ADR 0004 — Comércio com Stripe Checkout (test mode)

**Status:** aceito

- Preço sempre do servidor; carrinho → cotação (15 min) → reserva transacional com `SKIP LOCKED` → Checkout Session
  com chave de idempotência por pedido. Conflito no 1/1 retorna 409.
- Pagamento só é confirmado por webhook assinado (`constructEvent` com corpo bruto), persistido e deduplicado antes
  de processar; a URL de retorno apenas consulta status. Reservas expiram confirmando com a Stripe antes de liberar.
- Métodos de pagamento via `STRIPE_PAYMENT_METHOD_CONFIGURATION` (Dashboard), não hard-coded.
- Live bloqueado: `STRIPE_MODE=live` exige `STRIPE_LIVE_APPROVED=yes` e chave live correspondente; checkout também
  depende da flag `commerce.checkout` (desligada por padrão). Estornos são manuais e auditados.
