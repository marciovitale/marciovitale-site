# ADR 0002 — Autenticação própria (scrypt + TOTP) e RBAC

**Status:** aceito

## Decisão
- Contas só para equipe do CMS (sem cadastro público). Senha com scrypt (salt por usuário), comparação em tempo constante,
  hash fictício para e-mail inexistente (evita enumeração), rate limit por IP e por conta no Postgres.
- Sessão opaca: cookie `mv_session` HttpOnly/SameSite=Lax/Secure em produção, token guardado só como SHA-256, 12 h, revogável.
- MFA TOTP (RFC 6238) obrigatório para todos os papéis; segredo cifrado com AES-256-GCM (`TOKEN_ENCRYPTION_KEY`).
- Papéis: OWNER, EDITOR, PUBLISHER, COMMERCE, EVENTS, SOCIAL, AUDITOR (matriz em `src/lib/auth/rbac.ts`); toda ação checa no servidor.
- Ações do CMS são Server Actions com verificação de origem (CSRF) e auditoria com redação de campos sensíveis.

## Alternativas
Auth.js/Clerk: dependência externa ou provedor pago para um único operador; descartado em P0. Pode ser revisto (passkeys em P1).
