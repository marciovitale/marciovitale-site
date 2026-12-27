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
