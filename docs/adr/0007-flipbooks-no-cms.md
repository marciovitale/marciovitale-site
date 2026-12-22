# ADR 0007 — Flipbooks montados e liberados no CMS

**Status:** aceito (pedido do proprietário, 2026-12-22)

Antes, a página da coleção montava o flipbook sozinha com todas as obras públicas. Agora cada flipbook é um registro
próprio (`flipbooks`), ligado a uma coleção, montado em `/cms/flipbooks`.

- **Montagem e versão no ar são separadas.** `draft_pages` é a curadoria em andamento; `published` é a cópia liberada
  (null = fora do site). Salvar nunca muda o site; liberar copia a montagem salva; retirar apaga só a cópia.
- **Páginas:** obra (imagem de frente, legenda opcional), imagem avulsa da Mídia ou texto (vazio = página em branco).
  Guardadas em JSON validado por Zod (`flipbook-pages.ts`), porque são sempre lidas e gravadas em bloco.
- **Liberar não fura a revisão.** No site só entram obras publicadas e imagens aprovadas, com direitos liberados, e a
  coleção precisa ser pública. O CMS avisa quais páginas ficam de fora.
- **Permissões:** montar exige `art:write`; liberar e retirar exigem `art:publish` (PUBLISHER ou OWNER). Tudo auditado.
- **Obras novas na coleção não entram sozinhas** no flipbook: a inclusão é uma decisão de curadoria.
- A migração 0006 cria a montagem inicial das coleções com obras e mantém no ar só o da Geometria Caótica.

Rollback: a versão anterior do app ignora a tabela e volta a montar o flipbook automaticamente.
