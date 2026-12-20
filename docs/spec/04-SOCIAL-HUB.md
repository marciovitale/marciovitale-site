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
