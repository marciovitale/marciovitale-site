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
