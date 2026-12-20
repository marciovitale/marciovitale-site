# 06 — Roadmap, qualidade e lançamento

## 1. Backlog priorizado

P0 entrega a operação pública e o CMS utilizável; P1 amplia automações e conectores; P2 expande canais e sofisticação. Não tratar integrações dependentes de revisão como impedimento para publicar o site, mas nunca declarar prontas as funcionalidades não conectadas.

| ID | Prioridade | Épico / entregável | Dependência |
|---|---|---|---|
| INF-01 | P0 | Repositório, CI, ambientes, Neon, migrations, Vercel, secrets | contas aprovadas |
| SEC-01 | P0 | Auth, RBAC, MFA, auditoria, autorização server-side | INF-01 |
| UX-01 | P0 | Marca, design system, layout, Home, seis verticais, Sobre e rodapé | logo |
| CMS-01 | P0 | Conteúdo, versões, preview, aprovação e publicação/agendamento | SEC-01 |
| MED-01 | P0 | Biblioteca, uploads, derivados, metadados e privacidade | Blob |
| ART-01 | P0 | Import dry-run e revisão, obras, coleções e catálogo | MED-01 |
| ART-02 | P0 | Galeria, filtros, detalhe, zoom/explode, moldura e flipbook acessível | ART-01 |
| COM-01 | P0 | Produtos, preços, estoque, reserva, checkout test, webhook e reconciliação | ART-01, Stripe test |
| COM-02 | P0 | Pedidos, envio, consulta, estorno manual autorizado, certificado registrado/verificável | COM-01 |
| EVT-01 | P0 | Calendário, capa/convite templates, RSVP, QR, e-mail e export | CMS-01, e-mail |
| SOC-01 | P0 | Diretório, composer manual, calendário editorial, export e deep links | CMS-01 |
| AUD-01 | P0 | Contato, newsletter double opt-in, consentimento e privacidade | e-mail |
| SEO-01 | P0 | Sitemap, metadata, Open Graph, busca, robots, redirects, performance | conteúdo |
| QA-01 | P0 | Testes, revisão legal/fiscal, observabilidade, restore e lançamento | todos P0 |
| SOC-02 | P1 | Meta Instagram/Facebook e LinkedIn, OAuth e publicação real | revisão/escopos |
| SOC-03 | P1 | Inbox e insights elegíveis, retries, dashboards e alerts | SOC-02 |
| COM-03 | P1 | Fine Art numerada, certificados PDF assinados, entrega digital, Pix/assíncronos validados | COM-02 |
| EVT-02 | P1 | Invite Studio avançado, lista de espera, check-in, campanhas consentidas | EVT-01 |
| ART-03 | P1 | Export catálogo, dossiês, comparação/curadoria avançada, localização EN | ART-02 |
| SOC-04 | P1/P2 | Threads, YouTube conforme acesso | autorização |
| SOC-05 | P2 | TikTok, X, Pinterest, Bluesky, Mastodon, Telegram e demais adapters | APIs/custo/revisão |
| AUD-02 | P2 | Segmentação, relatórios e comentários moderados; IA assistiva opt-in | consentimento |
| COM-04 | P2 | Venda internacional, múltiplas moedas, frete integrado e eventos pagos | fiscal/logística |

## 2. Plano de execução em gates

- Gate A — foundation: `pnpm install --frozen-lockfile`, lint, typecheck, migrations local, testes mínimos; ADR com arquitetura e auth escolhidos; layout navegável responsivo. Sem chamadas live.
- Gate B — conteúdo: CMS autenticado, RBAC, media e publicação testados; seed aprovado; import dry-run e revisão de obras; nenhum arquivo privado exposto. Landing e galeria reais.
- Gate C — comércio: Stripe test com Stripe CLI, testes de concorrência, replays, falhas e conciliação; pedido e certificado verificáveis; termos revisados. Live permanece bloqueado até autorização expressa e configuração fiscal/operacional.
- Gate D — eventos e social manual: convites exportados, RSVP/capacidade, e-mail testado; planejamento multicanal; conta sem API funciona por fluxo manual.
- Gate E — lançamento: smoke preview/staging, revisão autoral de conteúdo e direitos, privacidade, acessibilidade, SEO, observabilidade, backups, restore e aprovação do owner. Deploy produção; habilitar apenas flags aprovadas.
- Gate F — conectores: por provedor, discovery oficial → OAuth sandbox → review → testes → aprovação de uso real → ativação gradual. Documentar limitação/custo e rollback.

## 3. Critérios de aceite globais (Given/When/Then)

| Cenário | Resultado obrigatório |
|---|---|
| Visitante sem sessão acessa `/cms` | redirecionado para login; API privada retorna 401/403; não vaza draft/PII |
| Editor sem role commerce altera preço | 403 mesmo por chamada direta de API |
| Editor altera texto publicado | público continua vendo versão anterior até nova publicação aprovada |
| Conteúdo agendado | aparece somente após horário e execução real; retry não duplica |
| PDF importado duas vezes | mesmos candidatos e assets, sem duplicar; divergência exige revisão |
| Obra com direitos pendentes | não sai em público nem pode ser comprada |
| Detalhe da obra no mobile | sem crop da assinatura; zoom e navegação acessíveis; alternativa simples à animação |
| SKU único comprado simultaneamente | no máximo um hold válido e uma venda; conflito 409 |
| Valor de checkout adulterado | ignorado/rejeitado; preço do servidor prevalece |
| Webhook duplicado ou fora de ordem | uma conversão e um fulfillment; nenhuma liberação indevida |
| Pagamento incerto | status pendente/manual_review e reserva protegida |
| RSVP última vaga concorrente | capacidade não ultrapassada; lista de espera ou resposta adequada |
| Convite expirado/revogado | não confirma presença indevida; não revela dados privados |
| Conta social sem escopo | ação bloqueada com motivo e fallback manual |
| Publicação social 429/timeout | retry com política; estado desconhecido e reconciliação antes de repostar |
| Usuário revoga consentimento | marketing interrompido, log preservado, pedidos transacionais mantidos quando necessário |
| Redução de movimento/teclado | todas as funções essenciais operáveis sem gesto/efeito obrigatório |
| Busca/sitemap | somente conteúdo publicado e autorizado, canônicos corretos |

## 4. Testes e CI/CD

- Unitários: dinheiro e arredondamento, validação, transições de estado, slug, políticas de direitos, capacidade, permissões, rendering de conteúdo e métricas. Vitest.
- Integração: Postgres real em branch/test DB isolado, migrations up, locks e constraints, roles, outbox/leases, webhook signatures, idempotency, TTL, retries, upload ACL. Não usar SQLite como substituto para testes de concorrência Postgres.
- Contratos: mocks Stripe/social/email para cenários 200/400/401/429/5xx/timeout e payload inválido; smoke com sandbox apenas. Validar esquema de responses.
- E2E Playwright: desktop Chromium/WebKit e mobile viewport; navegação, login/RBAC, CMS draft/publish, import, galeria/explode/flipbook, checkout test, confirmação, RSVP, newsletter, acessibilidade e links. Teste visual do logo, molduras, contraste, textos longos e capa de convite.
- Segurança: dependency audit, secret scan, SAST, negative authorization tests, XSS/SSRF/CSRF/IDOR, rate limit e uploads. Axe + verificação manual de teclado/leitor de tela. Sem dados reais em fixtures.
- CI: lint → typecheck → unit → integration → build → e2e/smoke; bloquear merge/deploy se testes críticos falharem. Preview isolado, produção com aprovação e migration job controlado. Migrations expand/contract, rollback de app compatível, não reverter dados financeiros destrutivamente.

## 5. Lançamento e operação

### Checklist de provisionamento

- [ ] Definir domínio pessoal e DNS; SSL, canonical e redirects.
- [ ] Criar projeto Vercel, Neon dev/stage/prod, stores Blob separados, roles e backup; orçamento/limites.
- [ ] Configurar auth owner e MFA; SMTP/provedor transacional com domínio autenticado; ambientes e logs.
- [ ] Cadastrar marca, fotos autorizadas, biografia, textos, catálogo, obras, links, SEO, navegação e contatos.
- [ ] Validar dados do vendedor, política de venda, impostos/nota fiscal, envio, seguro, devoluções, termos e privacidade; revisão profissional aplicável.
- [ ] Stripe test concluído; ativação live expressamente autorizada; webhook live, moeda e métodos elegíveis, reconciliação e rotina de estorno.
- [ ] Verificar acessibilidade, responsividade, performance, robots, sitemap, consentimento e analytics; testar restauração e monitoramento.
- [ ] Conectar redes prioritárias com credenciais próprias, escopos mínimos e review; validar publicação de teste explicitamente autorizada.
- [ ] Owner aprova conteúdo, preços, disponibilidade, dados de contato e primeiras campanhas. Nenhum placeholder público enganoso.

### Runbook mínimo

Webhook indisponível: verificar status do provedor, reprocessar eventos persistidos com idempotência, conciliar pedidos antes de liberar reservas. Falha social: pausar conta, verificar token/escopo/cota, reconciliar post remoto, retry aprovado. Vazamento suspeito: revogar credenciais, bloquear acesso, preservar evidência, avaliar notificação legal, rotacionar segredos. Restauração: restaurar em ambiente isolado, validar integridade e conciliar Stripe, assets e jobs antes de reativar. Registrar incidente, causa e ação corretiva.

## 6. Documentação oficial de referência

Verificação de fontes selecionadas em 19/12/2026; políticas, custos, escopos e versões devem ser reconfirmados na implementação. Links adicionais são pontos de partida de documentação, não garantia de disponibilidade de um recurso.

- Vercel Node: https://vercel.com/docs/functions/runtimes/node-js ; limites: https://vercel.com/docs/functions/limitations ; cron: https://vercel.com/docs/cron-jobs ; Blob: https://vercel.com/docs/vercel-blob ; upload direto: https://vercel.com/docs/vercel-blob/client-upload ; armazenamento privado: https://vercel.com/docs/vercel-blob/private-storage
- Neon serverless driver: https://neon.com/docs/serverless/serverless-driver
- Stripe Checkout: https://docs.stripe.com/checkout ; fulfillment: https://docs.stripe.com/checkout/fulfillment ; webhook: https://docs.stripe.com/webhooks ; Pix: https://support.stripe.com/questions/how-to-enable-pix-as-a-payment-method-in-brazil
- Meta Instagram: https://developers.facebook.com/docs/instagram-platform/ ; Page Feed: https://developers.facebook.com/docs/graph-api/reference/page/feed/ ; Threads: https://developers.facebook.com/docs/threads/ ; WhatsApp: https://developers.facebook.com/docs/whatsapp/
- LinkedIn Community Management: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-api-migration-guide?view=li-lms-2026-11
- YouTube Data API: https://developers.google.com/youtube/v3 ; upload: https://developers.google.com/youtube/v3/docs/videos/insert
- Spotify: https://developer.spotify.com/documentation/web-api ; embeds: https://developer.spotify.com/documentation/embeds
- TikTok: https://developers.tiktok.com/docs/en/content-posting-api-overview ; X: https://docs.x.com/x-api/getting-started/pricing ; Pinterest: https://developers.pinterest.com/docs/work-with-organic-content-and-users/create-boards-and-pins/
- Bluesky: https://docs.bsky.app/ ; Mastodon: https://docs.joinmastodon.org/api/ ; Telegram: https://core.telegram.org/bots/api
- WCAG: https://www.w3.org/TR/WCAG22/ ; OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- LGPD: https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm ; CDC: https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm ; Decreto 7.962/2013: https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm

## 7. Decisões que precisam de validação do proprietário

Domínio e nome final; visual/tema e fontes; fotos; lista e URLs de perfis; identidade fiscal da operação e conta Stripe; direitos de imagens/músicas/textos; precificação, tiragem, frete, embalagem, seguro e políticas; provedor de e-mail e autenticação; orçamento de APIs e frequência de sincronização; equipe e papéis; momento de lançamento. Implementar defaults seguros e flags desligadas para continuar desenvolvimento sem bloquear por esses dados. Não publicar fatos não confirmados ou ativar serviços pagos sem aprovação.
