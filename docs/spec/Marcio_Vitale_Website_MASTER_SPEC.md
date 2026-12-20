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

---

# 01 — PRD: produto, experiência e CMS

## 1. Visão e objetivos

O website centraliza a identidade multidisciplinar de Marcio Vitale em uma experiência coerente, sem reduzir o autor a um currículo corporativo ou a uma loja. Deve ser ao mesmo tempo casa digital, portfólio, publicação, galeria, agenda, canal de relacionamento e hub de distribuição. Cada área tem identidade editorial própria sob a mesma marca.

Proposta de valor: **Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.** Texto de trabalho, editável pelo CMS.

### Públicos e jornadas

| Público | Necessidade | Jornada principal |
|---|---|---|
| Admirador/colecionador | descobrir e comprar arte | Home → coleção → detalhe/zoom → compra ou consulta → checkout → acompanhamento |
| Curador/galerista/imprensa | conhecer produção e contatar | Sobre → currículo → coleção → press kit → contato |
| Ouvinte/músico | ouvir e conhecer composição | Música → lançamento → ficha técnica → player/embed → plataforma |
| Leitor | ler, descobrir livros e poesias | Autor/Escritor ou Pensamentos/Poesias → texto → relacionados → newsletter |
| Executivo/empresa | conhecer liderança, gestão e mentoria | Gestão → temas/cases → palestra/mentoria → formulário |
| Participante | confirmar presença | evento → convite/capa → RSVP → confirmação → calendário |
| Marcio/equipe | operar sem trocar de sistema | CMS → conteúdo → revisão → publicação → social → métricas |

Indicadores: visitas qualificadas por vertical; leitura e conclusão de textos; plays/cliques para plataformas; contatos; assinaturas confirmadas; conversão galeria/checkout; receita e estornos; inscrições e comparecimento; posts entregues, falhas e tempo de resposta. Medir sem rastreadores não essenciais antes da escolha de consentimento. Não inventar dados em produção.

## 2. Arquitetura de informação pública

| Rota | Conteúdo |
|---|---|
| `/` | hero, manifesto breve, seis verticais, destaques, obra em foco, lançamentos, agenda, newsletter, footer |
| `/sobre` | biografia, Mooca, trajetória artística e profissional, prática artística, currículo e contato |
| `/design-ilustracao` | apresentação, técnicas, coleções, projetos, galeria e catálogos |
| `/galeria` | acervo, filtros, busca, disponibilidade, originais/edições, seleção curatorial |
| `/galeria/colecoes/[slug]` | narrativa da coleção, grid, curadoria, catálogo flipbook, obras relacionadas |
| `/galeria/obras/[slug]` | obra em moldura preta, ficha, detalhes, história, disponibilidade, compra/consulta |
| `/galeria/certificados/[codigo]` | verificação pública mínima de certificado emitido, sem dados do comprador |
| `/carrinho`, `/checkout/retorno`, `/pedido/[token]` | carrinho, status verificado, acompanhamento protegido |
| `/musica-composicao` | discografia, composições, guitarra, projetos e bastidores |
| `/musica-composicao/[slug]` | faixa/álbum, capa, créditos, letra autorizada, player e links |
| `/autor-escritor` | livros, artigos, publicações, ORQESTRA e newsletters |
| `/autor-escritor/[slug]` | ficha de livro/artigo, trechos autorizados, compra externa ou interna quando configurada |
| `/pensamentos-poesias` | ensaios curtos, poesias, aforismos e diário criativo |
| `/pensamentos-poesias/[slug]` | leitura focada, autoria, data, tags, compartilhamento e relacionados |
| `/gestao-lideranca` | temas, trajetória, mentoria, palestras, cases autorizados, frameworks e links |
| `/gestao-lideranca/[slug]` | artigo/case/framework, contexto, CTA específico |
| `/nas-redes` | perfis oficiais confirmados, feed editorial unificado, embeds autorizados, newsletter |
| `/eventos`, `/eventos/[slug]` | calendário, exposição/show/palestra, capa, informações, RSVP e compartilhamento |
| `/convite/[token]` | convite individual quando necessário, resposta e revogação |
| `/imprensa` | press kit autorizado: biografias, logos, fotos licenciadas, releases, currículo e contato |
| `/busca` | busca transversal com filtros por vertical/tipo |
| `/contato`, `/newsletter`, `/privacidade`, `/termos`, `/politica-de-vendas`, `/acessibilidade` | formulários, preferências, políticas revisadas e suporte |
| `/cms/**` | ambiente autenticado separado visualmente e excluído da indexação |

Preparar prefixo `/en` e `hreflang` apenas para conteúdo realmente traduzido. Slugs estáveis; redirects 301 gerenciados; URLs canônicas. Não forçar tradução automática nem expor rascunhos.

## 3. Design system

### Direção visual

Editorial contemporâneo, minimalista, autoral. Arte é protagonista, interface funciona como galeria. Uso do SVG oficial Marcio Vitale; manter proporção e área de respiro, não redesenhar nem recolorir sem autorização. Extrair cor exata do SVG ao importar; tokens abaixo são propostas iniciais, não cores oficiais verificadas.

| Token | Valor proposto | Uso |
|---|---|---|
| `brand.navy` | #10233D | marca, texto, navegação |
| `canvas` | #F8F7F3 | fundo editorial |
| `surface` | #FFFFFF | cartões e conteúdo |
| `ink` | #161616 | texto primário |
| `muted` | #545B65 | texto secundário |
| `frame` | #101010 | molduras de arte |
| `dark.canvas` | #141519 | galeria imersiva |
| `dark.ink` | #F5F4F0 | texto em fundo escuro |
| `accent` | #D6A84B | detalhes pontuais; não usar em texto pequeno sem contraste testado |

Tipografia: títulos serif/editorial e corpo sans-serif legível (proposta: Source Serif 4 + Inter, fontes com licença verificada e hospedagem local). Grid 12 colunas desktop, 8 tablet, 4 mobile; largura máxima 1440 px; espaçamento 8 px; body 16–18 px; largura de leitura ~68 caracteres. Contrast ratio WCAG 2.2 AA: 4,5:1 texto normal, 3:1 grande e componentes relevantes. Não colocar texto sobre obra sem fundo opaco/overlay validado.

Componentes: `SiteHeader`, `MegaNav`, `Hero`, `VerticalCard`, `EditorialCard`, `ArtworkCard`, `ArtworkFrame`, `ArtViewer`, `CollectionGrid`, `FlipbookViewer`, `MusicEmbed`, `BookCard`, `PoetryReader`, `EventCard`, `InviteBuilder`, `SocialFeedCard`, `NewsletterForm`, `SearchDialog`, `ConsentManager`, `Breadcrumbs`, `Footer`, `EmptyState`, `ErrorState`, `Skeleton`. Estados de carregamento, vazio, erro, indisponível, foco e sucesso. Responsivo 320–1920+ px; menu acessível, teclado, leitor de tela e `prefers-reduced-motion`.

### Home

Hero com nome e assinatura visual, apresentação breve e CTAs “Explore meu universo” e “Visite a galeria”. Seis cartões com imagem própria e descrição. Obra em destaque; bloco música; livro/artigo; pensamento/poesia; gestão/liderança; próximos eventos; redes e newsletter. CMS controla ordem, visibilidade, imagem, texto, CTA e período de destaque. Evitar carrossel automático; respeitar velocidade e não fazer autoplay de áudio.

### Galeria e flipbook

Formato paisagem 16:9 para apresentação, não para recortar obras. Moldura preta e passe-partout quando necessário; imagem `object-fit: contain`; preservar assinatura e proporções. `/explode` é um modo de inspeção, não um endpoint de IA: zoom progressivo, pan, lupa, hotspots de detalhes cadastrados, tela cheia, teclado, zoom por toque, reset e alternativa acessível. Originais de alta resolução privados; versões de exibição com resolução aprovada. Nunca alterar o desenho ou gerar detalhes inexistentes.

Flipbook: visualização em dupla página no desktop, página única no mobile; gesto de arraste com prévia, sombra, curvatura e reversão; animação interrompível; botões anterior/próximo, sumário, contador, zoom e modo leitura simples. Integrar biblioteca de page-flip com licença e manutenção verificadas ou manter o modelo já criado com melhorias; teste visual e de performance antes de declarar fidelidade. Não prometer física perfeita. O HTML anterior é referência funcional e editorial, não código automaticamente confiável para embutir.

## 4. Requisitos das seis verticais

### D01 — Design & Ilustração

Coleções Geometria Caótica e Abstrato-Absurdo; obras independentes como Patonauta; desenhos digitais iPad, nanquim preto, marcadores, projetos de design, sketching e facilitação visual. Filtros por técnica, cor, ano (somente confirmado), coleção, disponibilidade e faixa de preço publicada. Acervo inclui obras não à venda e vendidas com indicação. Catálogo, dossiê, detalhes, certificado, catálogo PDF e flipbook. Comércio conforme 02.

### M01 — Música & Composição

Discos, singles, composições, projetos musicais, apresentações, bastidores e guitarra. Ficha: título, tipo, capa, autoria/compositores, intérpretes, créditos, data e ISRC se fornecido, duração, links por serviço, letra/partitura somente autorizadas, áudio próprio autorizado, status de direitos. Player acessível, sem autoplay; embeds Spotify/YouTube/SoundCloud onde permitido; Apple Music/Deezer/Bandcamp por links/embeds oficiais. Não importar nem hospedar streaming de terceiros sem licença. Discografia real a cadastrar.

### A01 — Autor & Escritor

Livros, artigos, ensaios, newsletters, publicações, projeto ORQESTRA. Ficha: título, capa, sinopse, edição, idioma, data, editora/ISBN se confirmados, formatos, compra externa/interna, excerpt e links. Leitor com sumário e tempo estimado, Open Graph, assinatura e referências. Não inferir vendas ou dados bibliográficos. Conteúdo do Substack/LinkedIn: link ou cópia autorizada, canonical definido por editor.

### P01 — Pensamentos & Poesias

Textos de formato livre, poemas com espaços/quebras preservados, tags, séries, publicação agendada, leitor limpo, cartões compartilháveis gerados a partir de texto aprovado, direitos e autoria. Comentários do site opcionais com moderação prévia (P2); não inventar depoimentos. Newsletter por temas.

### G01 — Gestão & Liderança

Trajetória de produto, design, agilidade, liderança, estratégia e IA; artigos, frameworks, palestras, mentorias, projetos e cases autorizados. Referências profissionais: AI2 Company, Agile Club, ORQESTRA, Management 3.0; validação antes de publicar logos de terceiros, certificações ou resultados. CTA para contato profissional; não misturar identidade fiscal ou dados de clientes da AI2 com a operação pessoal.

### S01 — Nas Redes

Diretório de canais oficiais, cards de conteúdo próprio selecionado, embed/preview permitido, filtro por canal e tema, link original, data real. Feed não depende de scraping. O CMS é a central de composição, revisão, publicação, agenda, métricas e inbox de canais suportados. Ver 04. Se não houver integração, exibir link manual confirmado, nunca ícone sem destino ou estatística falsa.

## 5. CMS: módulos e comportamento

| Módulo | Funções |
|---|---|
| Dashboard | conteúdo pendente, calendário, pedidos, reservas, eventos, fila de publicação, falhas, métricas |
| Conteúdo | criar/editar/revisar/agendar, rich text estruturado + export Markdown, SEO, tags, versões, traduções, preview |
| Acervo | obras, coleções, inventário, medidas, assinatura, status, ficha curatorial, imagens, hotspots, edição limitada, certificados |
| Loja | produtos/SKUs, preços, estoque, pedidos, envio, devoluções, estornos, conciliação e export |
| Música | lançamentos, faixas, créditos, letras autorizadas, links e mídias |
| Editorial | livros, artigos, poesias, pensamento, liderança, séries e CTAs |
| Eventos & convites | evento, landing, capa, editor de convites, RSVP, lista, export, check-in P1 |
| Mídia | biblioteca, tags, alt text, créditos, upload, recortes, direitos, uso, versionamento |
| Social Hub | conexões, composer, calendário, revisão, publicação, inbox, métricas, logs e fallback manual |
| Audiência | consentimentos, inscrições newsletter, segmentos opt-in, export, descadastro, pedidos LGPD |
| Marca e site | logo, tema, navegação, home, footer, links, redirects, SEO, integrações |
| Administração | usuários, papéis, logs, feature flags, saúde de integrações, backups e export |

### Workflow editorial

`draft → in_review → approved → scheduled → published → archived`; retorno a draft por nova revisão; publicação cria versão imutável e ponteiro da versão publicada. Conteúdo privado/embargado não aparece na API pública, sitemap, busca ou cache. Preview por token curto e `no-store`; expiração e revogação. Agendamento processado por job idempotente, UTC. Markdown importado renderizado com sanitização; sem HTML/JS arbitrário. Histórico com diff e restauração como nova revisão. Alterações em preço/estoque/identidade fiscal e envios externos são operações separadas com confirmação e auditoria.

### RBAC

`OWNER` tudo; `EDITOR` conteúdo e rascunhos de campanha; `PUBLISHER` aprovação/publicação editorial e social; `COMMERCE` pedidos, estoque e certificados (estorno exige permissão específica); `EVENT_MANAGER` eventos/RSVP; `SUPPORT` contatos e pedidos mínimos; `ANALYST` agregados; `VIEWER` leitura autorizada. P0 owner único; implementar autorização granular no servidor desde início. Proibir que usuários elevem a própria permissão; MFA para owner e ações sensíveis. Convites de usuário expiram, logs sem segredos.

---

# 02 — Galeria de arte, e-commerce, eventos e divulgação

## 1. Inventário e curadoria

Cada obra é um registro artístico independente do produto comercial. Identificador imutável sugerido `BV-YYYY-NNNN` (usar ano de registro, não inferir ano de criação), slug, título original opcional, título curatorial e aprovação, autor, data/precisão, técnica, suporte, gramatura, dimensões físicas em mm, proporção digital, assinatura/verso, condição, restauração, proveniência, local de guarda privado, exposições, publicações, direitos, coleção(s), texto breve/longo, tags, ficha e evidência por campo. Status dos dados: informado pelo artista, comprovado documentalmente, desconhecido, não aplicável, pendente, contraditório. Nunca preencher informação ausente com defaults apresentados como fatos.

Imagens: frente, verso, detalhe, assinatura, foto de escala, derivadas para galeria. `Asset` original privado, checksum SHA-256, resolução, MIME, direitos e fonte; `ArtworkMedia` ordenado com legenda e `alt`, hotspots com coordenadas normalizadas [0,1], recorte validado. Derivadas públicas escolhidas pelo autor. Preservar arquivo e proporção. Molduras virtuais e simulações em ambiente, se usadas, identificadas como mockup, não confundidas com fotografia de obra física.

Workflow: `draft → cataloged → reviewed → published → archived`. Visibilidade pública e vendabilidade independentes. Uma obra vendida pode continuar visível. Coleções com narrativa, capa, sequência de peças, núcleos curatoriais, destaques, catálogo e flipbook. Exportar ficha/inventário CSV/JSON, catálogo PDF opcional e imagens aprovadas. Criar checklists de verificação da documentação e conservação. Não publicar endereço de guarda ou documentos pessoais.

## 2. Tipos de oferta

| Tipo | Regra |
|---|---|
| Original físico 1/1 | Um único SKU vendável por original; unidade identificada, reserva exclusiva, sem estoque negativo |
| Edição Fine Art limitada | Obra-base + edição/variante; tamanho, papel, impressão, tiragem máxima e unidades numeradas; controlar provas de artista separadamente; não aumentar tiragem publicada |
| Reprodução aberta | Quantidade de estoque ou sob demanda explicitamente informada; não chamar original/edição limitada |
| Original digital | Declarar exatamente o que se vende (arquivo, licença, exclusividade se houver); autorização e entrega privada; não presumir transferência autoral |
| Livro/catálogo/serviço | SKU independente ou link externo; serviços sob consulta quando não houver preço |

O CMS permite `not_for_sale`, `inquiry_only`, `available`, `reserved`, `sold_out`, `withdrawn` como status derivados da oferta e estoque. Preço em centavos inteiros, BRL inicial, moeda ISO 4217; não gerar preço automático com base em nota curatorial. Se preço/medidas/condição/direitos ainda não aprovados, bloquear compra e oferecer consulta. Descontos e cupons devem ser aprovados, ter validade e limites; histórico de preço preservado. Exibir preço total e condições de entrega antes da confirmação. Moldura, envio e impostos como itens explícitos; não cobrar frete surpresa. Configurar política de venda e dados legais do vendedor antes do modo live.

## 3. Checkout Stripe: contrato funcional

### Jornada

1. Visitante seleciona SKU/variante, quantidade e destino permitido; carrinho anônimo com identificador aleatório, sem exigir cadastro.
2. Servidor revalida catálogo, preço vigente, disponibilidade, moeda, quantidade, destino, frete e validade da oferta; cria orçamento expiring e mostra total. O front nunca determina valor final.
3. `POST /api/checkout/session`: autenticação de sessão/carrinho, rate limit e idempotency key. Transação Postgres cria pedido preliminar e reserva das unidades exatas. Lock `SELECT ... FOR UPDATE` em ordem estável de SKU/unidade; se disputa, retornar 409. Registrar snapshot de título, variante, preço, frete, taxa e direitos.
4. Depois do commit, cria Checkout Session no Stripe com idempotency key estável por tentativa, `order_id` em metadata, `client_reference_id`, moeda, line_items a partir do servidor, URLs de retorno allowlisted. Não manter transação aberta durante chamada externa. Persistir IDs; outbox/reconciliação recupera resultado incerto usando mesma chave; não liberar estoque se sessão pode ter sido criada.
5. Redirecionar para Stripe-hosted Checkout; cartão e outros métodos elegíveis. Pix apenas se conta aprovada, BRL e regras operacionais compatíveis. P0 habilitar apenas métodos cujo tempo de confirmação possa ser reconciliado com reserva de original único; atrasados em P1 após testes, com estoque isolado até resolução definitiva. Não armazenar dados completos de cartão.
6. Página de retorno não confirma venda: consulta estado do pedido no servidor e mostra “Aguardando confirmação” até evento verificado. Token de acompanhamento com alta entropia e hash no banco; não expor PII por ID sequencial.
7. Webhook confirma assinatura com raw body, ambiente e conta esperados; grava evento deduplicado por `stripe_event_id` e responde somente após persistência durável. Job processa eventos e recupera sessão/payment intent pela API se necessário; valida `order_id`, currency, amount_total e payment status. Um único commit transforma unidade em vendida, registra pagamento e cria outbox de e-mail/fulfillment. Nunca usar apenas `checkout.session.completed` quando pagamento ainda está pendente.

### Estados e concorrência

- `orders.payment_status`: `pending`, `processing`, `paid`, `failed`, `expired`, `partially_refunded`, `refunded`, `disputed`, `manual_review`. Separar `fulfillment_status`: `unfulfilled`, `packing`, `shipped`, `delivered`, `returned`, `cancelled`, `digital_delivered`.
- `inventory_units.state`: `available`, `reserved`, `sold`, `withdrawn`; `reservations.state`: `held`, `converted`, `released`, `investigate`.
- Alinhar prazo de reserva ao expiry aceito pelo Stripe (não supor TTL arbitrário do provedor). Job de expiração deve solicitar expiração de sessão aberta, confirmar situação definitiva e só então liberar estoque. Se pagamento atrasado/estado incerto, manter reserva em investigação. Cancel URL não libera automaticamente. Em corrida, payment confirmado prevalece; inconsistência gera `manual_review`, sem revenda nem reembolso automático descontrolado.
- `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, eventos de refund/disputa relevantes: validar IDs e estado atual, suportar repetição e ordem invertida. Refund parcial não altera disponibilidade. Reposição de original após devolução só por operador após inspeção física e resolução financeira.
- Reconciliação agendada compara Stripe x pedidos x unidades; registrar divergências, não criar venda fictícia. Para chargebacks, preservar histórico e controlar acesso digital conforme termos. Estorno solicitado no CMS requer motivo, confirmação explícita, valor e idempotência; manter auditoria, respeitar direitos do consumidor.
- Entrega física: Brasil inicialmente; cálculo por tabela configurável ou integração futura de frete; retirada se habilitada, rastreio, embalagem protetora e seguro conforme política. Internacional apenas após frete, impostos, câmbio e termos revisados. Entrega digital: link temporário autenticado, escopo de licença e limite razoável; e-mails transacionais sem marketing embutido por padrão.

## 4. Certificados e direitos

Emitir certificado quando autor aprovar ficha e assinar (assinatura eletrônica ou manual validada). Código único, versão, obra/unidade, título, autor, data/precisão, técnica, suporte, dimensões, tiragem, foto, assinatura e declaração. PDF privado + QR público para estado `valid`, `revoked` ou `replaced`; verificação pública exibe dados artísticos mínimos e não nome/endereço do comprador. Não apresentar como autenticação pericial externa. Registrar transferência de titularidade em histórico privado; certificado novo substitui anterior sem apagar versão. Compra de suporte físico não transfere automaticamente direitos de reprodução; termos de licença aprovados por autor. P0 registro e verificação; P1 geração PDF e workflow de assinatura. Sem NFT/blockchain como requisito.

## 5. Eventos e convite com capa

Tipos: exposição, vernissage, show, lançamento de música/livro, palestra, workshop, encontro. `Event` contém título, slug, resumo, texto completo, tipo, início/fim, timezone IANA, modalidade presencial/online/híbrida, local/endereço ou link privado, mapa externo opcional, acessibilidade, capacidade, política de convidados, janela RSVP, imagem de capa, alt, créditos, organizador, CTA, status `draft/published/cancelled/completed`. Não publicar local privado sem aprovação. Data e hora devem corresponder à fonte fornecida.

### Invite Studio

- Editor visual de convite baseado em templates: galeria minimalista, show, lançamento editorial, palestra. Logo oficial, capa de obra autorizada, título, data, local, texto, QR/URL, nome do anfitrião e CTA; contraste garantido por área opaca ou fundo controlado.
- Canvas com presets 1200×630 Open Graph, 1080×1350 feed, 1080×1920 stories, 1920×1080 landscape, A4 PDF impressão; recortes não destrutivos, safe area, preview por formato e campos obrigatórios. P0 templates com render server-side a PNG; P1 editor livre com slots, camadas e export PDF; nenhum logo distorcido.
- Gerar landing pública, link compartilhável e QR; convites pessoais com token aleatório hash, expiração, limite de acompanhantes configurável, revogação. QR de RSVP público aponta para landing, QR individual de check-in não contém PII.
- RSVP sem conta: nome, e-mail, número de acompanhantes permitido, acessibilidade opcional e consentimento separado para newsletter. Transação controla vagas/capacidade, idempotência, confirmação e lista de espera. Cancelamento libera vaga conforme política e promove espera de forma auditável. Enviar confirmação com arquivo `.ics`, opção de cancelar e local/horário. Nunca expor lista de participantes no site.
- Segmentos e mailing: somente contatos autorizados e finalidade compatível, preview de mensagem, confirmação explícita de disparo, log de entrega/erro/descadastro, limites por provedor, testes internos. Sem envio em massa não solicitado. WhatsApp depende de conta Business/API e consentimento; fallback link/cópia manual. Integração social via composer (04), não publicar automaticamente ao salvar evento.
- P1 check-in com QR/tokens de uso único, visão capacidade/comparecimento, export CSV com permissão. Cancelamento/remarcação dispara aviso transacional após aprovação. Eventos pagos P2 com SKU e política próprios, sem misturar inventário de arte e lotação.

## 6. Critérios de aceite específicos

- Duas tentativas simultâneas de compra de original resultam em no máximo uma reserva convertida; outra recebe indisponibilidade. Repetir 100 vezes no teste concorrente.
- Retorno de checkout sem webhook não envia obra, não certifica pagamento. Webhook inválido rejeitado; evento repetido/out-of-order não duplica venda, e-mail nem entrega. Sessão expirada com pagamento pendente não libera original até resolução.
- Editor consegue cadastrar obra com campo desconhecido, publicar acervo não vendável e depois habilitar oferta após validação; todas as mudanças são auditadas.
- Capa e convites exportam nos formatos previstos, sem corte do texto/logo, com QR testado e links válidos. Última vaga em RSVP tem controle de concorrência, revogação e confirmação. Eventos passados não aparecem como futuros.

---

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

---

# 04 — Social Hub: gestão centralizada de canais e relacionamento

## 1. Princípio

O CMS controla o planejamento e a operação do conteúdo em todos os canais cadastrados, mas cada rede tem capacidades específicas. A integração deve ser extensível por adapters, baseada nas APIs oficiais, com autorização explícita do titular da conta. Nem toda rede oferece publicação, comentários, mensagens, edição, métricas ou importação. Não simular operação, não automatizar navegação privada ou utilizar cookies de sessão extraídos. A ausência de capacidade resulta em fluxo manual assistido, não em erro silencioso.

## 2. Matriz inicial de canais

Capacidades abaixo são objetivos condicionais, não permissões adquiridas. Validar conta, produto de API, escopos, quotas, revisão, custos, políticas e versões vigentes no início de cada conector. `A` = adapter planejado, `L` = links/embeds ou operação manual; `C` = capacidade condicional a permissões e modalidade de conta.

| Rede | Presença pública | Publicação pelo CMS | Interação / métricas | Prioridade |
|---|---|---|---|---|
| Instagram | perfil, embeds autorizados | C: conta profissional, mídia e formatos suportados | C: comentários, insights, mensagens elegíveis; não acesso irrestrito a DMs | P1 |
| Facebook | página/perfil por link | C: página administrada; não prometer perfil pessoal | C: comentários, insights, inbox da página | P1 |
| LinkedIn | perfil, newsletter, posts | C: publicação como membro ou organização, escopos distintos | C: leitura/engajamento e analytics conforme produto aprovado; não prometer inbox pessoal | P1 |
| Threads | perfil/link | C: API oficial, escopos e formatos suportados | C: respostas/insights permitidos | P1/P2 |
| YouTube | canal, vídeo, playlists | C: upload autorizado, auditoria e quotas | C: comentários do canal, estatísticas elegíveis; vídeos privados em projetos não aprovados quando aplicável | P1/P2 |
| Spotify | artista, releases, embeds | L: lançamento via distribuidora; não enviar músicas pelo Web API | C: metadados/playlists conforme acesso; não assumir dados Spotify for Artists | P0 links / P2 adapter |
| Apple Music, Deezer, Bandcamp, SoundCloud | artista, faixas, embeds oficiais | L inicialmente; distribuição externa e APIs autorizadas quando disponíveis | L/C: relatórios próprios autorizados | P0/P2 |
| Substack | newsletter, artigos, links/RSS permitido | L: export/cópia e abertura do editor; não presumir API oficial de escrita | L: import manual ou integração oficialmente disponível | P0/P2 |
| TikTok | perfil, vídeo | C: Content Posting API; auditoria e fluxo de consentimento; sem aprovação pode ficar privado | C: métricas autorizadas; não presumir DMs/comentários universais | P2 |
| X | perfil, links | C: API oficial, orçamento por operação e limites | C: replies/metrics conforme acesso | P2 |
| Pinterest | boards, pins | C: API oficial de pins | C: métricas de conta elegível | P2 |
| Bluesky | perfil, links | C: AT Protocol/OAuth conforme implementação vigente | C: threads/replies/estatísticas públicas disponíveis | P2 |
| Mastodon | perfil e instância | C: API da instância/OAuth | C: notificações e replies autorizados | P2 |
| WhatsApp | link de contato confirmado | C: Business Platform/Cloud API, templates e opt-in; não conta pessoal | C: atendimento de conversas elegíveis, janelas e políticas aplicáveis | P0 link / P2 API |
| Telegram | canal/link | C: bot autorizado como admin | C: eventos/mensagens que o bot recebe conforme privilégios | P2 |
| Vimeo, Behance, Dribbble, Medium, Goodreads, demais | links e embeds permitidos | L até confirmação de API oficial e direitos | L até confirmação | P0 diretório / P2 expansão |

**Contas conhecidas para validar no onboarding:** Instagram `@marciovitale`, LinkedIn `/in/marciovitale`, Substack `[IA]GORA?`, Spotify artista. URLs específicas não fornecidas permanecem pendentes; não adivinhar identificadores. Perfis de marcas/empresas externas só entram com autorização e escopo de conta separado. Todas as demais contas devem ser cadastradas ou confirmadas pelo proprietário.

## 3. Experiência do CMS

### Central de conexões

Card por provedor: não conectado, conectando, conectado, escopo insuficiente, revisão pendente, token expirado, quota/custo atingido, falha, revogado ou manual. Exibir conta vinculada, escopos autorizados, capabilities reais, expiração e última sincronização. Botão conectar via OAuth/PKCE, revogar e apagar credencial local, reautorizar e testar conexão. Nenhum segredo renderizado. Se o usuário desconectar, pausar jobs daquela conta e preservar apenas dados autorizados conforme política de retenção.

### Composer multicanal

- Origem: obra, coleção, evento, música, livro, artigo, pensamento ou postagem livre; versão imutável do conteúdo de origem, link canônico e UTMs configuráveis.
- Master editorial + variante por plataforma (copy, hashtags, alt, mídia, formato, CTA, link, idioma, conta). Previews realistas, com indicação de que o layout final depende da plataforma. Validador de mídia/duração/dimensões/tamanho/texto conforme regras obtidas do adapter. Não truncar sem mostrar preview.
- Upload/reuso de mídias aprovadas; presets 1:1, 4:5, 9:16, 16:9, 1200×630; preservar obra, crédito e margens seguras. Conteúdo musical, imagens e citações dependem de direitos e restrições do canal. IA assistiva opcional P2 apenas para rascunho/reformulação, sem publicar ou inventar fatos.
- Calendário semanal/mensal e fila por rede, timezone local; salvar rascunho, aprovar versão, escolher contas, publicar agora ou agendar. Confirmação explícita para postagem externa, aviso de custo quando aplicável; aprovação invalida se conteúdo/mídia/conta mudar. Modo manual: copiar texto, baixar mídia/capa, abrir plataforma e marcar postagem manual com URL e horário, jamais reportar como publicação API confirmada.
- Status por entrega: `draft → awaiting_approval → approved → scheduled → queued → publishing → published / failed / blocked / unknown / manual_required / cancelled`. Master agrega estados parciais. Ao cancelar, parar entregas ainda não enviadas; não prometer remoção do post publicado. Edição/exclusão remota apenas se adapter permitir, com confirmação, log e reconciliação.

### Inbox e moderação

Threads e mensagens por conta com fonte, IDs remotos, contexto mínimo, timestamps, status, responsável, prioridade e deep link. Filtrar comentários, menções e DMs que a API realmente permite. Responder pelo CMS após preview/confirm, dentro das regras e janelas de resposta da rede. Não enviar mensagens automáticas em massa, não responder fora de janela permitida, não coletar dados privados desnecessários. Se leitura/escrita indisponível, abrir plataforma e marcar acompanhamento manual. Moderar/ocultar/excluir somente se permitido e confirmado. Dados de inbox privados no CMS, não no feed público. Sincronização por webhook quando suportada ou polling incremental; dedupe por provedor/conta/external id. Manter cursor e data de última atualização.

### Métricas e analytics

Dashboard por canal, conta, conteúdo, período e campanha. Impressões, alcance, cliques, reações, comentários, compartilhamentos, salvamentos, plays, seguidores somente se disponíveis e com definição da plataforma. Persistir snapshots com fetched_at e janela. N/A para métrica indisponível; zero significa zero reportado. Não somar alcance único entre redes como pessoas únicas; evitar comparar métricas com denominadores distintos. Taxas calculadas com definição exibida, sem divisão por zero. UTM e conversões do site com consentimento aplicável. Controle de orçamento/quota por provedor; cache permitido, frequência configurável, pause quando atingir limite.

## 4. Contrato do adapter

```ts
type Capability = 'publish_text'|'publish_image'|'publish_video'|'publish_carousel'|
  'read_comments'|'reply_comments'|'read_messages'|'reply_messages'|
  'read_metrics'|'delete_post'|'edit_post'|'embed';
interface SocialAdapter {
  provider: string;
  capabilities(accountId: string): Promise<Capability[]>;
  beginConnect(input: ConnectInput): Promise<ConnectRedirect>;
  completeConnect(input: OAuthCallback): Promise<ConnectedAccount>;
  refresh(accountId: string): Promise<void>;
  revoke(accountId: string): Promise<void>;
  validate(input: ChannelVariant): Promise<ValidationResult>;
  publish(input: ApprovedVariant, idempotencyKey: string): Promise<PublishResult>;
  reconcile(input: DeliveryReference): Promise<DeliveryState>;
  pull?(cursor: SyncCursor): Promise<SyncPage>;
  reply?(input: ApprovedReply): Promise<RemoteMessageRef>;
  metrics?(input: MetricsQuery): Promise<MetricSnapshot[]>;
  verifyWebhook?(request: RawWebhook): Promise<VerifiedEvent[]>;
}
```

Tipos auxiliares implementados por módulo com schemas. Feature flags por provedor, conta e capability. Provedores sem suporte implementam apenas funções pertinentes ou adapter manual. OAuth state one-use e associado à sessão, token encryption, refresh antes de expirar e revogação; leases impedem refresh concorrente. Retry-After e rate limits, budget cap e backoff. Em timeout de publicação marcar `unknown`, reconciliar pelo remote id/status ou revisão manual antes de tentar novamente; prevenir duplicidade. Não usar token único de superusuário para todas as contas.

## 5. Critérios de aceite

- Um artigo pode originar variantes Instagram/LinkedIn/Threads e agendar separadamente; cada entrega tem status real, copy aprovada e link remoto quando confirmado.
- Uma conta sem escopo de mensagens mostra função indisponível, não botão que falha silenciosamente. Desconexão pausa fila; token expirado bloqueia publicação e alerta owner.
- Mock de 429 respeita Retry-After; timeout ambíguo não republica automaticamente. Mensagem respondida não duplica em retry; métricas ausentes são N/A.
- Feed público só exibe itens autorizados, não inbox, e permite retirar um item sem necessariamente deletar o post externo.

---

# 05 — Conteúdo inicial, portfólio e importação

## 1. Conteúdo editorial base (rascunhos aprováveis)

### Home

**Marcio Vitale**

Arte, música, palavras e pensamento. Diferentes formas de criar, conectar e transformar.

Sou artista independente, ilustrador, desenhista, compositor, guitarrista, autor e profissional de design, produto e liderança. Este é o espaço em que minhas diferentes linguagens se encontram: das linhas de um desenho à construção de uma ideia, de uma composição musical à reflexão sobre o mundo.

CTA: Explore meu universo | Visite a galeria.

### Sobre — biografia

Nascido em São Paulo, capital, no tradicional bairro italiano da Mooca, Marcio Vitale iniciou sua relação com o desenho aos oito anos, quando descobriu nos lápis de cor e no papel uma maneira particular de expressar sua criatividade. A partir da observação do cotidiano e da experimentação gráfica, desenvolveu uma prática que transita entre a abstração, a geometria intuitiva, o humor e o absurdo.

Artista independente, ilustrador, desenhista, compositor e guitarrista, utiliza tanto o iPad quanto canetas de nanquim preto e marcadores coloridos. Geometria Caótica e Abstrato-Absurdo representam vertentes de sua produção artística, nas quais formas, cores, conexões e narrativas improváveis podem coexistir. Sua atuação em design, facilitação visual, gestão, produto e liderança amplia o repertório de uma prática multidisciplinar.

Autor do projeto ORQESTRA e cofundador e CPTO da AI2 Company, Marcio também se dedica à escrita, ao pensamento crítico e à reflexão sobre organizações, tecnologia e criatividade. Confirmar cargos atuais, direitos de logos e datas antes da publicação.

### Prática artística

Minha prática nasce da vontade de criar. Trabalho com desenho digital no iPad e com técnicas manuais, explorando o nanquim preto, os marcadores coloridos e o papel. Nem sempre parto de um conceito definido: uma linha desencadeia outra, uma forma estabelece uma conexão e, aos poucos, a composição encontra sua própria organização.

Esferas, circuitos, conduítes, formas geométricas e organismos imaginários constituem parte do meu vocabulário. A geometria e o caos, a abstração e a figuração, a ironia e o absurdo convivem sem que cada elemento precise carregar um significado explícito. Como músico, encontro afinidades entre a criação visual e a música: ritmo, pausa, repetição, contraste e improvisação.

**Zero por cento de compromisso com a perfeição.**

### Descrições das verticais

- **Design & Ilustração:** universos visuais construídos entre o traço manual, a criação digital, a geometria e o absurdo. Explore coleções, projetos e obras disponíveis.
- **Música & Composição:** um espaço para composições, guitarra, lançamentos, experimentações e bastidores musicais.
- **Autor & Escritor:** livros, artigos e ensaios sobre ideias, organizações, criatividade e transformação.
- **Pensamentos & Poesias:** palavras que nascem da observação, da inquietação e da liberdade de pensar.
- **Gestão & Liderança:** reflexões e práticas sobre produto, estratégia, pessoas, agilidade, design e inteligência artificial.
- **Nas Redes:** encontre minhas publicações e canais oficiais em um só lugar.

### Geometria Caótica — curadoria

Entre a precisão da geometria e a liberdade do gesto, linhas, cores e formas estabelecem relações inesperadas. Circuitos imaginários, estruturas modulares e arquiteturas improváveis compõem uma linguagem visual em que ordem e caos podem coexistir. O conceito de Abstração Geométrica Lúdico-Sistêmica é uma leitura curatorial proposta, não um movimento histórico reconhecido. Preservar distinção entre interpretação e intenção declarada.

### Abstrato-Absurdo — curadoria preliminar

Campo de experimentação visual que aproxima gestualidade, formas orgânicas, humor, abstração e combinações improváveis. A diversidade do arquivo exige seleção editorial e verificação individual antes de publicar técnica, data, título ou disponibilidade. Não declarar evolução cronológica sem datas confirmadas.

## 2. Ativos disponíveis para importação (não incluídos no ZIP)

| Arquivo conhecido | Uso / regras |
|---|---|
| `MV LOGO WIREFRAME NAVY BLUE.svg` | logo oficial; sanitizar SVG, preservar identidade |
| `Série_Geometria_Caótica_by_Vitale_2018_2024-07-14_02.23.29.pdf` (pode existir variação Unicode ou sufixo `(1)`) | 73 páginas visualizadas; importar como registros candidatos; não presumir 73 originais físicos |
| `Abstrato-Absurdo.pdf` | PDF Portfolio com 184 imagens incorporadas identificadas anteriormente; extrair embedded files, não apenas a página de apresentação Acrobat; identificar duplicatas/variações |
| `Geometria_Caotica_ByVitale_Flipbook.html` | referência de layout, 77 páginas incluindo abertura, obras selecionadas e acervo; não servir JS bruto sem revisão; recriar em React com dados CMS |
| `Marcio_Vitale_Curriculo_Artistico_2026.pdf` | currículo artístico; publicar somente versão revisada pelo autor |
| `image(2).webp` / `image(3).webp` | Patonauta e Sem título (2026) conforme inventário anterior; verificar correspondência e direitos antes da importação |

Fotos de autor, links de artista Spotify, discografia, capas de livros, textos, poemas, publicações, eventos e perfis sociais reais ainda precisam ser fornecidos/confirmados. Não criar conteúdo pessoal fictício nem buscar e republicar fotos de terceiros.

## 3. Seleção inicial de Geometria Caótica

Títulos curatoriais adotados pelo autor na conversa; associar por página do PDF, verificar visualmente imagem e não alterar assinatura. Datas, técnica e suporte individuais permanecem pendentes de confirmação, ainda que a reprodução tenha uma data de assinatura.

| Página | Título | Núcleo proposto |
|---:|---|---|
| 6 | Anatomia das Conexões | Anatomia das conexões |
| 9 | Organismo Sistêmico | Anatomia das conexões |
| 12 | Campo de Propagação | O caos organizado |
| 20 | Frequências Cromáticas | A gramática da ordem |
| 22 | Arquitetura Modular | A gramática da ordem |
| 25 | Geometria Suturada | Anatomia das conexões |
| 29 | Identidade Circuitada | Anatomia das conexões |
| 48 | Código Cromático | A gramática da ordem |
| 59 | Labirinto das Conexões | O caos organizado |
| 62 | Simetria Instável | A gramática da ordem |
| 66 | Sem Sentido | O caos organizado |
| 68 | Arquitetura Impossível | A geometria do impossível |
| 73 | Dobraduras do Caos | A geometria do impossível |

Os 60 demais registros devem entrar no acervo complementar como candidatos, inicialmente privados/rascunhos, com título original desconhecido salvo inscrição confirmada. Capa sugerida: página 59, após aprovação. Nenhuma obra ganha preço pela importação.

### Obras independentes — seed com dados declarados

- Patonauta: título declarado; execução fim de novembro/início de dezembro de 2026; desenho manual em nanquim preto, papel Opaline 180 g/m², A4 horizontal 297 × 210 mm, original único e assinatura na frente; verso branco; condição perfeita declarada pelo autor, não inspecionada fisicamente; sem COA emitido. Narrativa autoral: um pato deixa um planeta sufocado pela tecnologia; ironia em torno da migração. Sem preço confirmado.
- Sem título (2026): designação provisória, criação declarada 19/12/2026, técnica e suporte como Patonauta, original único, verso branco, sob guarda do artista, condição perfeita declarada; não há certificado; criação espontânea, sem simbologia pretendida. Afinidade estética com Geometria Caótica, pertencimento formal não confirmado; manter independente. Destinada à comercialização, preço a definir.

Revalidar metadados com o autor antes da primeira publicação. Não gerar certificado nem SKU vendável automaticamente.

## 4. Pipeline de migração / seed

1. Criar `private-import/` fora do Git; armazenar fontes e checksums. Verificar MIME e tamanho. Para PDF, extrair páginas em resolução apropriada e arquivos incorporados via ferramenta local confiável, com proteção contra paths maliciosos. Não executar scripts embutidos.
2. Gerar manifest CSV/JSON: `source_file_sha256,source_locator,original_filename,asset_sha256,width,height,mime,proposed_title,collection,review_status,rights_status,notes`. `source_locator` = número de página ou ID/nome do embedded file. Deduplicar exatos por SHA e apontar similares perceptuais para revisão humana, sem apagar variações.
3. Dry-run: contagem de páginas/arquivos, duplicatas, falhas, tamanho, obras candidatas, mapeamento e preview de contact sheet. Sem upload público. Registrar import_run ID e manifesto imutável.
4. Upload privado, geração de derivados, criação idempotente de assets/obras candidatas e relações, por chave `(source_hash,source_locator)`; não duplicar em rerun. Se uma obra já existir, sugerir vínculo sem sobrescrever dados aprovados.
5. Revisar título, data, técnica, suporte, proporção, direitos, créditos, imagem, texto e status. Publicar explicitamente apenas registros aprovados. Gerar derivados públicos depois da aprovação; armazenar alta resolução privada. Preço, estoque e COA são fluxos separados.
6. Seed do site com textos-base, seis verticais, placeholders editoriais discretos quando não houver conteúdo (sem dados fictícios), links confirmados, navegação e tema. Conteúdo seed entra em draft, exceto páginas mínimas aprovadas para demo claramente sinalizada. Exibir estados vazios reais.

### Taxonomias

Verticais, tags de tema (arte, geometria, conexões, música, criatividade, design, liderança, IA, poesia), coleção e núcleo; técnica (digital iPad, nanquim preto, marcador colorido, outras, desconhecida); tipo de obra; ano/precisão; direitos; status editorial e comercial. Taxonomias editáveis com alias, merge controlado, slug e redirecionamentos.

---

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

---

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

---

# CLAUDE.md

Leia `AGENTS.md` e o PRD/SPEC modular (`01-PRODUTO-E-UX.md` até `06-DELIVERY-E-TESTES.md`, disponíveis nesta pasta ou em `docs/spec/`). O documento `README.md` define decisões, escopo e ordem de implantação. Use o kickoff de AGENTS.md; siga as mesmas regras de segurança, direitos autorais, inventário 1/1, Stripe, APIs oficiais e testes. Em projeto existente, preserve arquitetura e dados até concluir discovery e ADR. Não execute ações live sem aprovação. Registre estado real de implementação e pendências.
