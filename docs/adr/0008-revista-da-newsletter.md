# ADR 0008 — Newsletter em formato de revista

**Status:** aceito (pedido do proprietário, 2026-12-27)

- **Fontes.** O Substack publica o texto completo num RSS aberto: cada post vira uma edição sozinho, sem token. O LinkedIn
  não oferece leitura de newsletter pessoal e não lemos sessão logada: essas edições entram como Artigo no CMS, marcado com
  "Incluir na revista". Se o mesmo texto estiver nos dois (mesmo slug ou mesmo link original), vale a versão do CMS.
- **Texto intacto.** O HTML é sanitizado no servidor e perde só o que é da plataforma (assinatura, botões). As frases em
  destaque são as que o autor marcou como citação ou caixa. Nada é reescrito nem resumido.
- **Diagramação no navegador** (`src/components/revista/paginate.ts`). O texto é medido e quebrado em páginas de tamanho
  fixo (560×700 em duas colunas; 400×500 em uma coluna no celular) e a página é ampliada por `transform`, então a quebra
  de linha não muda com a tela. O `FlipbookViewer` ganhou páginas diagramadas (`node` + `pageSize`), com links clicáveis.
- **Acessibilidade e busca.** O texto completo também está na página, em "Ler em texto corrido". O canonical aponta para a
  publicação original, quando existe.
- **Falha do RSS** não derruba a página: as edições do CMS continuam e o Substack volta na próxima leitura.

## Atualização (2026-12-27): artigos avulsos e textos do LinkedIn

- A revista tem dois tipos: **edição** da [IA]GORA? e **artigo** avulso (`meta.magazineKind = "artigo"`). O artigo usa o mesmo flipbook, mas leva o nome do autor na capa, não o da revista, e fica em prateleira própria.
- Os textos vieram da cópia de dados que o LinkedIn entrega ao autor, sem leitura automática do site. Ficam em `content-import/revista/` e entram pelo `pnpm import:magazine` (no `vercel-build`), que só cria o que não existe: depois disso o texto é do CMS.
- Essa cópia omite alguns blocos de destaque. Só entram textos completos; as três edições com trechos faltando esperam o autor.
