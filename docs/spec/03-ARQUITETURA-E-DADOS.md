# 03 — Arquitetura, dados e contratos técnicos

## 1. Arquitetura proposta

Stack obrigatória respeitada: React JS no frontend, Node JS no backend, Postgres Neon, Vercel. Implementar monólito modular inicialmente: Next.js App Router (React/SSR/SSG + route handlers Node), TypeScript strict, Tailwind CSS e componentes acessíveis, Drizzle ORM + migrations SQL revisáveis, Zod para validação, Auth.js ou provedor OIDC aprovado, Stripe Node SDK, Vercel Blob para objetos, e-mail transacional por adapter, Playwright/Vitest. Escolher versões estáveis compatíveis com o runtime Node LTS suportado na Vercel, validar docs no kickoff, travar lockfile; não fixar versões fictícias nesta SPEC. Caso exista SPA React já desenvolvida, avaliar migração/SSR antes de substituir.

```mermaid
flowchart LR
  U[Visitante] --> V[Vercel / Next.js React]
  A[Admin CMS] --> V
  V --> N[Node Route Handlers / Services]
  N --> DB[(Neon PostgreSQL)]
  N --> B[Vercel Blob público e privado]
  N --> ST[Stripe Checkout]
  ST --> WH[Webhook verificado]
  WH --> DB
  C[Vercel Cron / scheduler] --> W[Jobs + outbox]
  W --> DB
  W --> S[Adapters sociais OAuth]
  W --> E[Email transacional]
  S --> WH2[Webhooks sociais]
  WH2 --> DB
```

SSR/ISR para páginas públicas publicadas; tag-based revalidation após commit da publicação; checkout, pedido, certificado dinâmico sensível, CMS e APIs privadas `no-store`. Vercel Functions não são workers permanentes: cron aciona lotes curtos, limites do plano verificados, retries persistidos no banco; para processamento pesado, vídeo/transcodificação ou SLA subminuto, fila gerenciada/worker externo aprovado. Não usar memória ou filesystem efêmero como persistência. Região de funções próxima ao Neon, testar latência no Brasil; horários UTC no cron e persistência. Conexão pooled serverless; transações interativas reais via driver compatível (Pool/WebSocket ou conexão Postgres adequada); não usar consultas HTTP avulsas para emular lock transacional. `DATABASE_URL` runtime e `DATABASE_URL_DIRECT` apenas migrations quando exigido. Role runtime sem DDL, role migration separada.

### Estrutura sugerida

```text
src/
  app/(public)/...                       # rotas públicas e metadata
  app/cms/...                            # rotas admin
  app/api/...                            # route handlers finos
  components/{ui,editorial,art,commerce,events,social}/
  modules/{identity,content,media,art,commerce,events,audience,social,search}/
    domain/                              # regras e tipos
    application/                         # casos de uso
    infra/                               # repos e adapters
  lib/{db,auth,validation,crypto,observability,config}/
  jobs/{runner,outbox,scheduled-publication,inventory-reconcile,social}/
  styles/
drizzle/{migrations,meta}/
scripts/{seed,import-art,verify-assets,backup,restore-check}.ts
tests/{unit,integration,e2e,fixtures}/
public/brand/                            # logo autorizado, não originais
private-import/                           # gitignored
.env.example
vercel.json
AGENTS.md
CLAUDE.md
docs/spec/
```

## 2. Modelo lógico Postgres

Todos os IDs internos UUID, `created_at/updated_at timestamptz`, autor de mudanças onde aplicável, `deleted_at` apenas quando retenção exigir; exclusões/anonimizações conforme finalidade. Slugs por tipo/idioma; `CHECK`, FK, `UNIQUE`, índices, enum/check coerentes. Valores em centavos `bigint` com limites; JSONB para dados variáveis, não para invariantes de venda. Migrations versionadas e testadas, sem `db push` destrutivo em produção.

| Tabela | Campos essenciais e constraints |
|---|---|
| `users`, `roles`, `user_roles`, `sessions` | identity provider subject único, e-mail normalizado, status, roles, sessão segura; adaptar ao auth escolhido |
| `site_settings`, `navigation_items`, `home_sections`, `redirects` | chaves únicas, locale, ordenação, ativação, JSON schema validado, URL destino allowlist |
| `contents` | id, type (`page/article/poem/thought/book/music/project/case`), vertical, slug, locale, status, draft_version_id, published_version_id, schedule_at; unique(type,locale,slug) |
| `content_versions` | content_id, version_no, title, summary, body_json, markdown_source, cover_asset_id, seo_title/description, author, review info, published_at; unique(content_id,version_no); version imutável depois de publicar |
| `tags`, `content_tags`, `content_translations` | tags normalizadas e relações M:N; tradução vinculada a conteúdo real |
| `assets`, `asset_variants`, `asset_usages` | checksum, storage_key único, original filename, mime, width/height, bytes, visibility, rights_status, credit, source, alt, approval, derivatives, referência de uso |
| `collections`, `collection_artworks` | slug único, título, cover, texto, ordem, núcleo, status, destaque; unique(collection_id,artwork_id) |
| `artworks` | inventory_code único, slug, original_title nullable, curatorial_title/approved_at, artist, creation_date/precision/year nullable, medium, support, grammage, width_mm/height_mm nullable, signature, condition, provenance, rights, private_location, status, public flag, narrative, seo |
| `artwork_facts`, `artwork_media`, `artwork_hotspots`, `artwork_history` | campo/valor/fonte/evidence_status, asset/role/position, hotspot x/y/w/h [0,1] e caption, eventos de proveniência/condição; versionamento |
| `editions` | artwork_id, edition_code único, medium, format, edition_size > 0, rights, locked_at; tamanho imutável após publicação |
| `products`, `skus`, `sku_prices` | produto aponta para obra/edição ou livro/serviço; SKU único, type, availability, fulfillment type, currency, active; preço versionado, vigência e amount_minor >= 0; somente um preço ativo por moeda/SKU |
| `inventory_units` | sku_id, artwork_id para original, edition_id, serial_no, state, active_reservation_id; unique(edition_id,serial_no); índice único parcial sobre artwork_id para unidade original; serial dentro da tiragem (serviço/trigger) |
| `carts`, `cart_items`, `quotes` | token hash, TTL, SKU, qty > 0, quote snapshot e validade; unique(cart_id,sku_id) |
| `orders`, `order_items` | public_code único, token hash, payment/fulfillment status, currency, total_minor, snapshot de endereço cifrado quando pertinente, customer_id nullable, title/price snapshots, totals, stripe ids únicos, approved terms version |
| `reservations`, `reservation_units` | order_id, status, expiry, sku/unit, histórico; índice parcial único em unidade para hold ativo; alterações transacionais |
| `payments`, `refunds`, `shipments`, `digital_grants` | provider IDs únicos, amount, status, tracking, grant hash/expiry, snapshots; sem PAN/CVC |
| `certificates` | code único, artwork_id, unit_id, version, status, signature proof, private PDF, public metadata, replaced_by; um certificado vigente por unidade |
| `music_releases`, `music_tracks`, `music_credits`, `music_links` | content_id, cover, duration, ISRC nullable, credits, rights, verified URL, platform, track position |
| `books` | content_id, ISBN nullable, edition, publisher nullable, authorized excerpt, formats, verified purchase link |
| `events`, `event_invites`, `event_rsvps`, `event_checkins` | dados de evento, capa, capacidade > 0 ou null, timezone, status, token_hash, guest_limit, RSVP state/party_size > 0, confirmation, unique(event_id,normalized_email) quando aplicável, check-in único por RSVP |
| `invite_templates`, `invite_renders`, `campaigns` | template schema, render dimensions/asset, campaign draft/approval, schedule, consent basis, channels, status |
| `contacts`, `consents`, `subscribers`, `contact_requests`, `privacy_requests` | normalized email, origem, finalidade/base legal, consent version, opt-in/out timestamps, request status; dados mínimos, PII restrita |
| `social_accounts`, `social_credentials` | provider, external account id, handle, account type, scopes, capabilities, expiry, status; unique(provider,external_id); encrypted access/refresh token separado |
| `social_posts`, `social_variants`, `social_deliveries` | master content/ref, revision, approved_by, channel variant, assets, schedule, status, attempt, remote_id/URL, idempotency key, error sanitized; unique(variant_id,revision,account_id) |
| `social_threads`, `social_messages`, `social_metric_snapshots` | provider/account/external ids únicos, thread, direction, body if permitted, timestamps, cursor; métricas por nome/provider/window, fetched_at, nullable se ausente |
| `webhook_events`, `outbox`, `jobs`, `job_attempts` | provider/event id unique, raw payload restrito/redigido conforme retenção, state, lease_until, run_after, dedupe_key unique, attempt_count, backoff, dead-letter |
| `audit_logs`, `feature_flags`, `search_documents` | actor, action, entity, redacted diff, request_id, timestamp; flags server-side; search index só conteúdo publicado |

### Invariantes e índices

- `order.total_minor = subtotal + shipping + tax - discount`; cada item guarda snapshot. Validar soma na aplicação e transação; impedir valores negativos ou overflow. Uma moeda por pedido.
- Locks e constraints protegem exclusividade do original. Gerar unidades de tiragem em transação; não duplicar serial. Reposição é transição explícita auditada. Proibir exclusão de registro financeiro necessário.
- `content_versions` pertence ao content referenciado; validar FK composta ou trigger. Nenhuma versão draft é retornada em endpoint público. FTS com `tsvector` config portuguesa e fallback simples, GIN, `unaccent`/trigram se suportado; indexar publicações/revogações no commit/outbox.
- Índices: `contents(vertical,status,published_at)`, `artworks(status,creation_year)`, `jobs(status,run_after,lease_until)`, `reservations(status,expires_at)`, `orders(payment_status,created_at)`, `social_deliveries(status,scheduled_at)`, `events(status,start_at)`; unique nos IDs remotos; FK indexes conforme consultas.

## 3. API e contratos

JSON versionado, validação Zod, paginação cursor, `requestId`, erros estruturados `{ error: { code, message, fields? }, requestId }`. HTTP 400/401/403/404/409/422/429/500 apropriados. No admin, autenticar e autorizar por ação e recurso; não aceitar `ownerId` arbitrário. Server components podem chamar services diretamente; manter contratos para webhooks e client interactions. Não expor PII/segredos em payloads públicos.

| Método / endpoint | Contrato resumido |
|---|---|
| GET `/api/v1/content?vertical&type&cursor` | publicados apenas; filtro e cursor validado |
| GET `/api/v1/artworks?collection&medium&availability&cursor` | DTO público, disponibilidade real, variantes aprovadas |
| GET `/api/v1/artworks/:slug` | ficha pública, imagem derivada, SKUs; sem arquivo mestre |
| GET `/api/v1/search?q&vertical&cursor` | resultados publicados, rate limit |
| POST `/api/v1/cart/items` | `{skuId,quantity}`, sessão assinada, preço no servidor |
| POST `/api/v1/checkout/quote` | `{cartId,postalCode,country}` → quoteId, totals, expiry |
| POST `/api/checkout/session` | `{quoteId}`, Idempotency-Key → `{orderCode,checkoutUrl}`; 409 conflito |
| GET `/api/v1/orders/:token/status` | status mínimo, token hash e rate limit |
| POST `/api/webhooks/stripe` | raw signature verification; durably enqueue, 2xx after commit |
| GET `/api/v1/certificates/:code` | status e dados públicos mínimos |
| POST `/api/v1/events/:slug/rsvp` | dados mínimos, inviteToken opcional, idempotência, capacity check |
| POST `/api/v1/newsletter/subscribe` | consent + double opt-in token; confirmação e unsubscribe separados |
| POST `/api/v1/contact` | formulário validado, honeypot/rate limit e captcha quando necessário |
| `/api/admin/contents`, `/artworks`, `/collections`, `/assets`, `/skus`, `/orders`, `/events` | CRUD granular, version/ETag para concorrência, ações publish/archive/refund/certify separadas |
| POST `/api/admin/assets/upload-token` | role, MIME/size/path restrictions, client upload autorizado |
| POST `/api/admin/events/:id/render-invite` | template + format, validação e asset result |
| `/api/admin/social/accounts`, `/posts`, `/deliveries`, `/threads`, `/metrics` | connect/status/disconnect, draft/approve/publish, inbox e métricas por capability |
| GET `/api/oauth/:provider/start`, `/callback` | owner/role, state one-use, PKCE quando suportado, redirect URI exata |
| POST `/api/webhooks/social/:provider` | challenge/signature conforme provedor, replay/dedupe |
| GET/POST `/api/jobs/run` | CRON_SECRET, lock/lease, batch limitado, sem acesso público |

## 4. Jobs e consistência

Outbox gravada na mesma transação que mudança de domínio. Runner reivindica lote via `FOR UPDATE SKIP LOCKED`, define lease + token; executa fora da transação, atualiza somente com lease token válido; leases expirados retomáveis. Backoff exponencial com jitter e Retry-After; máximo de tentativas por tipo; dead-letter e intervenção. Idempotência local e do provedor quando suportada; se resultado externo incerto, reconciliar antes de retry, especialmente social e pagamento. Não prometer exactly-once para APIs externas. Cron: publicar agenda, processar outbox, reconciliar estoque/pagamentos, atualizar capabilities/tokens, sync social com limites, limpeza conforme retenção, backup. Se plano Vercel não suporta frequência exigida, contratar scheduler/queue adequado ou ajustar SLA; exibir horário real e atraso, não falsificar entrega.

## 5. Mídia e importação

Vercel Blob com stores separados público/privado. Upload direto do browser com token escopado e verificação de papel, prefixo, tamanho, tipos; quarentena, inspeção magic bytes, proteção de decompression bombs, scanner quando necessário, processamento assíncrono. SVG aceito somente de administrador, sanitizado ou servido como imagem segura; proibir JS ativo, HTML/iframe arbitrário. Derivadas AVIF/WebP/JPEG com dimensões aprovadas, thumbnails, `srcset`, alt text e EXIF removido das cópias públicas (preservar original privado). Vídeo/áudio grandes por provedor autorizado ou storage com streaming adequado; não transcodificar arquivos enormes em request. Entrega privada autorizada e temporária; URLs permanentes públicas não servem de controle de acesso. Backups de Blob independentes.

## 6. Segurança, privacidade e operação

- OAuth/OIDC com MFA, cookies HttpOnly Secure SameSite, CSRF para mutações, sessões revogáveis, PKCE/state, allowlists, rate limits por IP/conta, proteção contra brute force. Server-only secrets; sem `NEXT_PUBLIC_` para chaves privadas. Encryption envelope AES-GCM com chave rotacionável/KMS para tokens, endereços sensíveis; logs redigidos, menor privilégio e auditoria.
- OWASP: XSS (sanitizar rich text/URLs), SQLi (parametrizar), SSRF (não buscar URLs arbitrárias; hosts permitidos, bloqueio IP privado e redirects), IDOR, upload, CSP com domínios de embeds/Stripe necessários, HSTS, referrer policy, noindex CMS. Validar assinaturas webhook, timestamp/replay e limites. Testes de autorização negativos obrigatórios.
- LGPD: inventário de dados/finalidade/base legal, coleta mínima, consentimento explícito separado para newsletter/marketing quando aplicável, prova/revogação, acesso/correção/eliminação/portabilidade conforme regras e retenção legal. Embeds e analytics não essenciais carregados após escolha pertinente. Política clara sobre operadores/transferências. PII não entra em modelos de IA ou ferramentas externas sem base e autorização. Checkout/termos/devoluções revisados segundo CDC e e-commerce; não excluir direito de arrependimento de forma genérica por ser arte. Revisão jurídica/fiscal antes de live.
- Observabilidade: logs estruturados com requestId, métricas de erros/latência/filas/webhooks/estoque/conexões, alertas para falhas críticas, dashboard administrativo. Sem tokens ou dados de cartão. Backup Neon conforme plano + export cifrado independente, cópias de objetos e teste de restauração trimestral; RPO alvo 24h ou melhor, RTO alvo 4h a validar; dados financeiros reconciliáveis com Stripe.
- Acessibilidade WCAG 2.2 AA, teclado, foco, labels, contraste, alt, transcrições/legendas autorizadas, movimento reduzido; performance alvo LCP <2,5s, INP <200ms, CLS <0,1 no p75 em páginas públicas, medição real; otimizar imagens e lazy load.

## 7. Variáveis de ambiente (nomes propostos)

```dotenv
APP_URL=
DATABASE_URL=
DATABASE_URL_DIRECT=
AUTH_SECRET=
AUTH_PROVIDER_CLIENT_ID=
AUTH_PROVIDER_CLIENT_SECRET=
OWNER_EMAIL=
BLOB_PUBLIC_READ_WRITE_TOKEN=
BLOB_PRIVATE_READ_WRITE_TOKEN=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
STRIPE_MODE=test
CRON_SECRET=
TOKEN_ENCRYPTION_KEY=
EMAIL_PROVIDER_API_KEY=
EMAIL_FROM=
EMAIL_REPLY_TO=
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
YOUTUBE_CLIENT_ID=
YOUTUBE_CLIENT_SECRET=
TIKTOK_CLIENT_KEY=
TIKTOK_CLIENT_SECRET=
X_CLIENT_ID=
X_CLIENT_SECRET=
PINTEREST_CLIENT_ID=
PINTEREST_CLIENT_SECRET=
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_BUSINESS_ACCOUNT_ID=
# demais provedores sob feature flag; tokens de usuário cifrados no banco
```

`.env.example` somente nomes, sem segredos. Separar preview/staging/production, Stripe test/live, DB branches e Blob stores. Não compartilhar tokens entre ambientes. Configurar SPF/DKIM/DMARC, domínios callback e webhooks. Fail closed em produção se configuração crítica faltar; demo deve ser explicitamente marcada e incapaz de efetuar chamadas live.
