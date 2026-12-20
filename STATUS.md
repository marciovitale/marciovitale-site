# STATUS — 2026-12-20

Escopo: **P0** da spec (`docs/spec/06`). Ambiente verificado: local (Postgres 16, `next build` + `next start`).
Nada foi publicado, nenhum deploy, nenhuma chamada live a Stripe, redes ou e-mail.

## Verificado
| Check | Resultado |
|---|---|
| `pnpm test` (Vitest, Postgres real) | 33/33 ✓ — inclui 100 rodadas de compra concorrente do mesmo 1/1 (1 venda, demais 409), webhook duplicado/fora de ordem, expiração de reserva, RSVP última vaga, versões de conteúdo, newsletter double opt-in |
| `pnpm test:e2e` (Playwright, desktop + mobile) | 33 ✓ / 1 skip — páginas públicas sem erro de JS, rascunho não exposto (página, API, sitemap), CMS exige login, CSV admin protegido, menu móvel |
| Fluxo CMS manual (Playwright) | login → cadastro de MFA TOTP → painel → acervo → ficha da obra ✓ |
| `pnpm typecheck` / `pnpm lint` / `pnpm build` | ✓ (lint: 4 avisos de variáveis não usadas) |
| `pnpm import:art` | testado com PDFs sintéticos: páginas, anexos de Portfolio (nome com `../` saneado), dedupe, falha sinalizada, commit idempotente |

## Implementado (P0)
- Site público: home, 6 verticais, Sobre/Imprensa/políticas (via CMS), galeria com filtros, coleções, obra (zoom, hotspots, tela cheia, JSON-LD), flipbook, certificados verificáveis, busca (FTS português), eventos/RSVP/convite/ICS, newsletter double opt-in, contato, Nas Redes, sitemap/robots, estados vazios reais.
- CMS: login + MFA obrigatório, RBAC, conteúdo com versões/preview/aprovação/agendamento/restauração, acervo com evidências por campo, mídia com aprovação, coleções, oferta 1/1 e preços, pedidos/fulfillment/estorno manual, eventos/convites/RSVP/CSV, audiência/CSV, Social Hub manual (variações + URL publicada informada), configurações (frete, flag de checkout), auditoria.
- Comércio Stripe test: carrinho, cotação, reserva transacional, Checkout Session idempotente, webhook assinado, reconciliação, consulta de pedido por token.
- Segurança: CSP e headers, CSRF por origem, rate limit, logs redigidos, segredos fora do Git, triggers anti-delete financeiro.
- Scripts: `db:migrate`, `seed` (tudo rascunho), `owner:create` (sem senha padrão), `import:art` (dry-run + commit privado).
- CI: `.github/workflows/ci.yml` (lint → typecheck → testes → build → e2e).

## Páginas do CMS e narração (2026-12-20)
- Toda Página publicada no CMS tem endereço próprio `/<slug>` (ex.: `/pratica-artistica`). No formulário: "Mostrar no rodapé" e "Mostrar como destaque na seção" (Sobre ou uma das verticais). O editor mostra "Onde aparece no site".
- Botão "Ouvir" em páginas, conteúdos das verticais, apresentação das verticais, obras e coleções. Usa o áudio da ElevenLabs quando existe; senão, a voz do navegador (pt-BR).
- Áudio ElevenLabs: gerado ao publicar (`after()`), pelo botão "Gerar narração agora" no CMS, no cron diário e no `vercel-build` (`pnpm narration:generate`, até 10 por build). Guardado no Blob; `assets.source_locator = narration:<sha256 do texto>`, então texto igual não gera de novo e texto alterado gera áudio novo. Voz Carla; acima de 700 caracteres, Christine; no plano gratuito, vozes padrão da conta. Limite de 6.000 caracteres por texto.
- Obras e coleções usam só a voz do navegador por enquanto (economia da cota gratuita da ElevenLabs).

## Pendente / bloqueado
| Item | Depende de |
|---|---|
| Logo oficial SVG no cabeçalho (hoje wordmark tipográfico provisório) | arquivo `MV LOGO WIREFRAME NAVY BLUE.svg` |
| Importação real de Geometria Caótica, Abstrato-Absurdo, Patonauta, Sem título | arquivos em `private-import/` |
| Upload dos originais para storage privado em produção | decisão de storage privado (Blob privado ou bucket) |
| Deploy Vercel + Neon, webhook Stripe test, e-mail transacional | contas/credenciais e OK do proprietário |
| DNS GoDaddy → Vercel | OK do proprietário (passo a passo em `docs/deploy.md`) |
| Revisão de textos (Sobre: cargos, AI2, datas), políticas legais/fiscais, perfis sociais confirmados | autor |
| P1: OAuth/publicação real em redes, PDF de certificado assinado, Pix, Invite Studio avançado | P1 |

## Conhecido
- Páginas "não encontrado" dentro de rotas com streaming respondem HTTP 200 com `noindex` (comportamento do Next com Suspense); o conteúdo não é exposto.
- Cron em plano Hobby roda 1×/dia (ver `docs/deploy.md`).
