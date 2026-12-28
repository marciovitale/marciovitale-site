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

## Galeria virtual (/visita) — em preview, aguardando aprovação final
- Aprovado pelo autor em 2026-12-20 para implementar em preview (não em produção).
- Rotas `/visita` (térreo) e `/visita/[pavimento]`: destaques, musica, palavras, gestao, terraco. Caminhada em CSS 3D: rolar anda no trilho; arrastar, bordas da tela, setas ou bússola giram 360º; "Olhar para trás"; visita guiada em lista; movimento reduzido sem amortecimento e giro em passos de 90º.
- 1º pavimento mostra **somente** obras públicas com `artworks.featured = true` (ordem por `featured_position`). Fora de produção, sem destaques, mostra molduras rotuladas "prévia"; em produção mostra "Em breve" + link ao acervo.
- CMS: ficha da obra → Status → "Obra em destaque" e "Ordem no destaque" (exige PUBLISHER/OWNER). Migração `0002_artwork_featured`.
- 4º pavimento: vídeos AI2 Prospect Hunter (marca autorizada pelo autor) em `public/media/ai2/` — loop de 15 s sem som + versão com som ao clicar. CTA aponta para `/gestao-lideranca` até haver URL oficial da AI2.
- 2º pavimento: player oficial do Spotify (artista `4GgEMaqd6EhejgwumQU7JT`) carregado só ao clicar; CSP `frame-src https://open.spotify.com`.
- Pendente: marcar destaques no CMS; URL do site da AI2; capas de álbuns individuais (hoje via embed do artista).
## Páginas do CMS e narração (2026-12-20)
- Toda Página publicada no CMS tem endereço próprio `/<slug>` (ex.: `/pratica-artistica`). No formulário: "Mostrar no rodapé" e "Mostrar como destaque na seção" (Sobre ou uma das verticais). O editor mostra "Onde aparece no site".
- Botão "Ouvir" em páginas, conteúdos das verticais, apresentação das verticais, obras e coleções. Só aparece quando existe áudio da ElevenLabs; a voz do navegador foi retirada do site em 2026-12-24.
- Áudio ElevenLabs: gerado ao publicar um conteúdo (`after()`), pelo botão "Gerar narração agora" no CMS, no cron diário e no `vercel-build` (`pnpm narration:generate`). Uma só rotina (`narrateAll`, em `src/modules/narration/service.ts`) cobre verticais, conteúdos, coleções, boas-vindas da galeria virtual e obras (destaques primeiro). Guardado no Blob; `assets.source_locator = narration:<sha256 do texto>`: texto igual não gera de novo, texto alterado gera áudio novo. Voz Carla; acima de 700 caracteres, Christine; obras com Rafaella. Limite de 6.000 caracteres por texto. Builds de prévia não geram áudio (gastavam a mesma cota).
- Plano gratuito da ElevenLabs: 10.000 créditos por mês e só vozes padrão ("provisória" no crédito do asset). Em plano pago, a rotina refaz sozinha os áudios provisórios nas vozes escolhidas. O log do build mostra plano, créditos restantes, data de renovação e quanto falta gerar.

## Publicações em Nas Redes (2026-12-27)
- `/nas-redes` mostra uma seção por rede confirmada e pública, só com incorporações oficiais (iframe da própria rede, carregado ao chegar perto da tela). Sem token, sem API privada, sem scraping.
- Feed automático do perfil: Instagram (6 mais recentes), Spotify (artista) e YouTube (endereço `/channel/UC…`). Liga e desliga em "Mostrar o feed do perfil" no canal (`social_accounts.show_feed`).
- Substack: lê o RSS público da publicação (`nome.substack.com/feed`), só título, resumo, capa e data, com cache de horas. Artigos e newsletters do LinkedIn entram pelo link, como cartão.
- LinkedIn não libera leitura do perfil pessoal (`r_member_social` é restrito a apps aprovados): as publicações entram pelo link, em CMS → Social → "Publicações em Nas Redes" (`social_feed_items`, migração `0008_social_feed`). Vale para qualquer rede; rede sem incorporação vira cartão com link. Ocultar ou tirar da lista não mexe na rede.
- Para mais de 6 posts automáticos do Instagram no visual do site: API oficial do Instagram (conta profissional + app na Meta), ainda não feito.

## Revista [IA]GORA? (2026-12-27)
- `/revista` (capas) e `/revista/<slug>`: a newsletter do autor diagramada como revista no flipbook do site. Ver `docs/adr/0008-revista-da-newsletter.md`.
- Substack: automático, pelo RSS público (`marciovitale1.substack.com/feed`, até 20 posts, cache de 1 h). `SUBSTACK_FEED_URL` troca o endereço em testes.
- LinkedIn: não há leitura automática. O texto entra em CMS → Conteúdo, tipo Artigo, com "Incluir na revista", capa e data da edição.

## Versão escura e futurista (2026-12-27, PR #25, no ar)
- Todo o site público fica escuro: fundo animado (`src/components/ambient/`) com feixes de ouro em diagonal e retícula de pontos em onda, superfícies de vidro translúcido e títulos em gradiente. Papel (mural, revista, flipbook, passe-partout) continua claro pela regra `.paper` de `ambient.css`.
- Parallax: `Ambient.tsx` move as camadas com o cursor e a rolagem; classe `depth` (data-depth, data-rise) põe um elemento no movimento, `tilt` inclina na direção do cursor e `drift` desloca na rolagem (só onde há `animation-timeline`).
- "Reduzir movimento" desliga tudo; o rodapé tem "Pausar animação do fundo". Só CSS e canvas 2D, sem WebGL.
- A animação de referência (Pinterest, autoria desconhecida) não foi copiada: `signal.ts` recria a linguagem com desenho próprio, palavras do site e códigos das coleções.
- Galeria virtual (2026-12-28): o botão "Entrar na galeria virtual" voltou à abertura da home, e `/visita` entrou no menu (computador e celular) e no rodapé.

## Um Vitale para cada habilidade (2026-12-27)
- Home, quatro verticais e Sobre abrem com o retrato do autor de cada habilidade: Composição & Música (chapéu e guitarra), Design e Criatividade (camisa jeans), Gestão e Tecnologia (terno preto), Letras e Poesias (chapéu e sobretudo). Textos e caminhos em `src/modules/content/personas.ts`; visual em `src/components/persona/`.
- Fotos do Drive do autor, só recortadas do fundo (`public/media/vitale/`). As duas com chapéu vêm da pasta "Ensaio Vitale - Outubro 2025" e foram geradas no Gemini pelo autor; confirmar com ele antes de publicar.
- `.stage` (persona.css) escurece uma área trocando os tokens de cor; desde a versão futurista vale para todo o site público (o CMS segue claro).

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

## Importação Geometria Caótica (flipbook, 2026-12-20)

- Fonte: `Geometria_Caotica_ByVitale_Flipbook.html` enviado pelo autor. Dados em `content-import/geometria-caotica/` (catalog.json + 73 imagens de exibição em webp, ~2048 px). Pasta privada no repositório, fora de `public/`.
- `pnpm import:catalog` (roda no `vercel-build`, idempotente por `import_source`): 73 obras em RASCUNHO, não públicas, direitos `pending`, assets com `approved=false`. 13 com título curatorial (núcleos I–IV), 60 como "Registro NN" (Acervo complementar).
- Não preenchido por falta de fonte: técnica, data, suporte, dimensões, preço. A descrição do flipbook entra em `narrative_short` e é marcada como leitura curatorial em `artwork_facts`.
- Divergência: página 62 "Simetria Instável" está no núcleo III (O caos organizado) no flipbook e em "A gramática da ordem" em `scripts/import-art.ts`. O importador seguiu o flipbook; confirmar com o autor.
- Publicação e destaque dependem de aprovação explícita do autor.

## Pavimento da música: um quadro por álbum (2026-12-20)

- Fonte: conteúdos publicados do tipo "music" em Música & Composição. Link do álbum no Spotify em "Link externo"; letras no corpo (Markdown, quebras preservadas).
- Capa e título oficial pelo oEmbed público do Spotify (`src/modules/music/albums.ts`, cache de dias). CSP libera `i.scdn.co` para as capas.
- Clique na capa: player do álbum (embed oficial), aba de letras, Seguir no Spotify (perfil do artista), Compartilhar (Web Share ou copiar link da página do álbum).
- Sem álbuns cadastrados: prévia mostra 4 espaços reservados; produção mostra só o player do artista.

## Galeria virtual v2 em WebGL (2026-12-20, preview)

- Motor: three.js + @react-three/fiber (`src/components/visita/GalleryScene.tsx`, `scene/World.tsx`, `scene/layout.ts`). Carregado só no navegador; sem WebGL, aviso e lista abaixo.
- Palco fixo na altura da tela: a roda do mouse avança de parada em parada sem rolar a página; arrastar gira 360º.
- Navegação estilo Street View: setas no chão e clique na obra levam a câmera até a frente da peça.
- Elevador na entrada de cada andar: portas abrem, câmera entra, portas fecham, chega no outro andar e sai.
- Ambientação por andar (`AMBIENCE`): cores, luminárias, bancos, sofás, estantes, plantas; pedestais, vitrines e totens com rótulo "espaço para…" só na prévia.
- Obra: holograma projetado da parede (modo holograma ou cores reais), painel lateral no próprio andar, audiodescrição com voz provisória do navegador (campo `audio` pronto para MP3 gravado/ElevenLabs).
- Esculturas: uma abstrata por andar, gerada a partir do nome do pavimento (sempre a mesma), girando devagar sobre pedestal iluminado (decisão do autor 2026-12-20).
- Totens premium: obras marcadas "Só apreciação" no CMS (`artworks.showcase`, migração 0003) aparecem no salão final do 1º pavimento em totem de acrílico com base preta, filete dourado e luz no topo; mesmo holograma e painel, com selo "não está à venda". O CMS impede oferta/SKU em obra de totem e impede marcar totem em obra com oferta. Saem da parede de destaques.
- Audiodescrição das obras: lê título, "Leitura curatorial" e os textos curatoriais curto e longo; ligada à obra como mídia `audio_description` e usada tanto na página da obra quanto em `/visita`. Gravação própria enviada pelo CMS nunca é trocada. Boas-vindas de cada andar: botão "Ouvir boas-vindas", sem autoplay. Vozes por andar em `src/modules/visita/voices.ts`; `ELEVENLABS_VOICE_ID` força uma voz única.
- Pendente do autor: ELEVENLABS_API_KEY no Vercel (e a voz Carla na biblioteca da conta), lista de produtos dos displays (links, obra relacionada, se é afiliado), quais obras vão para os totens, aprovação da ambientação e do estilo do holograma.

## Flipbooks no CMS (2026-12-22)

- `/cms/flipbooks`: criar, montar (arrastar, setas, posição), incluir obras, imagens da Mídia e páginas de texto, legendas, prévia com a virada real, liberar e retirar do site. Ver ADR-0007.
- Migração `0006_flipbooks`: Geometria Caótica continua no ar com as mesmas páginas; os demais começam não liberados.

## Três coleções em PDF importadas como rascunho (2026-12-22)

- Fonte: PDFs enviados pelo autor, uma obra por página. `content-import/abstrato-absurdo` (169, coleção MV-AA já existente), `content-import/art-e-abstrart-2019` (127, nova MV-AE) e `content-import/monsters-by-vitale` (39, nova MV-MO). Imagens em webp, 2048 px de largura.
- `pnpm import:catalog` cria tudo em RASCUNHO: obra não pública, direitos `pending`, imagem `approved=false`, coleção não pública, sem preço nem SKU. Rodar de novo não duplica nem sobrescreve edições do CMS.
- Título: o texto escrito na obra entra como designação provisória (124 obras); as demais ficam "Sem título (código)". Nenhum título foi confirmado pelo autor.
- O ano lido na assinatura fica em `artwork_facts` (`ano_na_assinatura`), sem preencher a data da obra. Técnica, suporte e dimensões seguem vazios.
- Núcleos (Organismos e conexões, Abstração e estruturas, Palavra e imagem, Figuras e personagens, Cenas e objetos, Monstros, Bichos) e descrições são proposta de curadoria, pendentes de revisão.
- 33 obras têm o fato `conferir_antes_de_publicar`: fotografias e versos de terceiros, retratos de pessoas reais, temas pessoais, variações e páginas sem assinatura.
- Pendente do autor: revisar e liberar cada coleção no CMS.

## Fichas das três coleções preenchidas (2026-12-22)

- Pedido do autor: obras completas e analisadas, prontas para publicação. `pnpm import:catalog` completa uma vez cada ficha em rascunho (fato `ficha_preenchida`) e só toca campo vazio ou ainda com o valor da importação.
- 211 títulos propostos para obras sem texto, como designação provisória; leitura curatorial das 335; cores calculadas; texto alternativo e descrição para busca.
- Ano vem da assinatura (331 obras; 4 sem assinatura visível ficam sem ano). Técnica "Desenho digital" é dedução a partir das imagens de iPad: falta o autor confirmar. Dimensões físicas não se aplicam.
- Direitos continuam `pending` e nada foi publicado por este passo.

## Flipbook em tela cheia (2026-12-22)

- Botão "Tela cheia" no leitor (site e prévia do CMS). Usa a API nativa do navegador; onde ela não existe (iPhone), o livro cobre a janela inteira. Sai pelo botão ou por Esc e volta à mesma página do livro e ao mesmo ponto da rolagem.
- No celular deitado, a tela cheia mostra página dupla.
## Galeria virtual: coleções (2026-12-22)

- Mezanino (`/visita/colecoes`): salão com um portal por coleção pública (capa, nº de obras). Fora de produção, coleções em rascunho também aparecem, marcadas como rascunho.
- Sala da coleção (`/visita/colecoes/<slug>`, salas seguintes em `/<n>`): até 14 obras por sala, na ordem da coleção; no fim do corredor, próxima/anterior, flipbook liberado e página da coleção.
- Atalhos para o Mezanino no térreo e na entrada do 1º pavimento (que continua só com destaques).

## Galeria virtual: navegação (2026-12-23)

- Clique em qualquer ponto do chão: a câmera anda até lá (sem entrar em paredes, móveis ou totens) e vira de frente para a peça mais próxima; anel branco marca o ponto sob o cursor.
- "Ampliar holograma" no painel da obra/álbum: o holograma vem para a frente do visitante e ocupa ~3/4 da altura da tela; painel vira barra compacta com "Reduzir".
- Displays de acrílico: vitrines viram paradas (olhar inclinado para baixo) e, junto com os totens, são percorridas pelo botão "Displays de acrílico (n/N)".
- Vídeos das TVs: botão "Tela cheia" (Fullscreen API; iOS usa webkitEnterFullscreen); ao sair, a TV continua tocando.

## Livro ORQESTRA em Autor & Escritor (2026-12-24)

- Pedido do autor: capa e citações do livro na área de Palavras. Conteúdo do tipo `book` em `/autor-escritor/orqestra`, em destaque no topo de `/autor-escritor` e na parede do 3º pavimento da galeria virtual.
- Fonte da capa, das citações e dos dados da edição: site oficial do livro (orqestra.team). `pnpm import:books` publica uma única vez por banco; edições ou arquivamento no CMS são mantidos.
- Só apresentação e link para o site do livro: sem preço, botão de compra ou link de loja (ADR 0006).
- CMS: em livros, a capa é uma imagem da Mídia do site e as citações são os blocos `>` do texto.

## Coleção Procreate importada como rascunho (2026-12-24)

- Fonte: 44 JPEGs da pasta "Coleção Procreate" do Drive do autor. `content-import/procreate`, coleção nova MV-PR, na ordem de envio. Imagens em webp, até 2048 px de largura; o painel Rock'n Roll (P08) fica em 4096 px por causa dos nomes miúdos.
- `pnpm import:catalog` cria tudo em RASCUNHO: obra não pública, direitos `pending`, imagem `approved=false`, coleção não pública, sem preço nem SKU. Nenhuma imagem repete obra do acervo (comparação visual automática).
- Fichas completas: 18 títulos vêm do texto escrito na obra, 1 do nome do arquivo (Abstrato I - MMXXV) e 25 são proposta. Ano lido na assinatura (2018 a 2026). Leituras, núcleos e cores são proposta. O link do arquivo de origem fica no fato `arquivo_de_origem`.
- 14 obras têm `conferir_antes_de_publicar`: retratos e nomes de pessoas reais, versos de canções, nome de banda, temas políticos, palavrão e estudos.
- Pendente do autor: revisar e liberar a coleção no CMS.

## Galeria virtual: sala das obras e painel de LED (2026-12-27)

- Planta dos croquis do Vitale no 1º pavimento e nas salas de coleção: quatro quadros em cada parede longa, duas paredes soltas com quadro nas duas faces, elevador numa ponta e painel de LED na outra, holograma central com a descrição da obra. As paredes soltas ficam uma de cada lado do eixo para o painel aparecer já na saída do elevador. Medidas em `ROOM` (`scene/layout.ts`); a presença de um item `led` no andar liga essa planta.
- Salas de coleção com até 12 obras, divididas por igual (`roomSlice`). Próxima e anterior ao lado do painel; salão, flipbook e página da coleção na parede do elevador. O 1º pavimento aceita mais fileiras e mantém os totens antes do painel.
- Caminhos contornam paredes soltas e holograma (`route`, grafo de visibilidade).
- Painel (`scene/Led.tsx`, `led-show.ts`): o visitante escolhe uma coleção ou todas; as obras passam em ordem aleatória, cerca de 8 s cada (16 tempos da música), inteiras e com as cores originais, e se dissolvem em padrões feitos da própria imagem. Lê `/api/v1/gallery/led`, só com obras públicas de coleções públicas: uma coleção entra no painel ao ser publicada no CMS. Movimento reduzido: só troca suave. Há botão de pausa.
- Doze efeitos feitos com a própria obra (`EFFECTS`), alternados sem repetir ou fixados pelo visitante. Desenhos em preto e branco ganham cor nos efeitos; a obra inteira aparece sempre nas cores originais.
- Piso da sala (`scene/NeonFloor.tsx`): escuro, com neon no contorno da sala, das paredes soltas e dos tapetes, e ondas de luz no compasso. Tapetes em `roomRugs` (`scene/layout.ts`), com cinco estampas originais desenhadas por `scripts/render-rugs.ts` em `public/media/galeria/tapetes/`. As cinco imagens que o autor enviou como referência não estão no site: só entram se ele confirmar a origem e o direito de uso.
- Quatro músicas originais que se alternam, sintetizadas por `scripts/render-led-track.ts` (partituras em `scripts/led-songs.ts`), sem samples: `public/media/galeria/painel-led*.mp3`. Cada uma dura 16 obras; títulos provisórios. A música só toca após um clique, baixa com a distância e para durante as narrações.

## Coleção Aleatória importada como rascunho (2026-12-27)

- Fonte: pasta "Coleção Aleatória - By Vitale" do Drive do autor, 111 JPEGs. `content-import/colecao-aleatoria`, coleção nova MV-AL, 108 obras em ordem de ano. O núcleo de cada obra é o ano lido na assinatura (2017 a 2026); 6 obras sem assinatura visível ficam em "Sem ano na assinatura", com a data vazia.
- Faltam os arquivos 107, 108 e 109 (não puderam ser baixados). Entram depois como registros 109 a 111, sem mudar os existentes.
- `pnpm import:catalog` cria tudo em RASCUNHO: obra não pública, direitos `pending`, imagem `approved=false`, coleção não pública, sem preço nem SKU.
- São obras em papel: o catálogo passou a aceitar `support`, `techniques` e `signature`. Técnica deduzida das digitalizações, a confirmar pelo autor. 38 títulos vêm do texto escrito na obra; os outros 70 e todas as leituras são proposta.
- 30 obras têm `conferir_antes_de_publicar`: estudos de marca, anotações de trabalho com valores e nomes, métodos de terceiros, versos, pessoas reais, tema familiar e uma folha digitalizada duas vezes.
- Narração: só é gerada para obra publicada, em build de produção.
- Pendente do autor: revisar e liberar a coleção.

## Mural de letras, canções e poesias (2026-12-27)

- `/mural`: varal com uma folha por texto (canção em papel amarelo com pauta, letra em folha pautada, poesia em papel branco), filtro por tipo e fixados no começo. `/mural/<slug>`: texto inteiro, player oficial do Spotify quando há link de faixa, narração quando gerada, créditos, compartilhar, anterior e próximo.
- Tipos novos `song` (Canção) e `lyric` (Letra), ao lado de `poem` (migração `0007_mural_types`, só acrescenta valores ao enum). Os três dividem o endereço `/mural/<slug>`; poesias deixam de ter página em `/pensamentos-poesias/<slug>` (não havia nenhuma publicada).
- CMS → Mural: formulário único para colar o texto e publicar em um clique (com permissão de publicar) ou salvar rascunho. O texto aparece como foi escrito; só `**negrito**`, `*itálico*` e linhas como `[Refrão]` são tratados.
- Letra ligada a um álbum aparece na página do álbum e na galeria virtual, quando o álbum não tem letras próprias no corpo.
- Correção geral: um texto publicado continua no site enquanto há rascunho novo em edição (antes saía do ar quando o cache expirava).
