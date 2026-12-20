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
