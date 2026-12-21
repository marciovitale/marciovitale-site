# ADR 0005 — Flipbook e visualizador de obra recriados em React

**Status:** aceito

O flipbook HTML original é só referência de layout (não servimos JS bruto). `FlipbookViewer` e `ArtViewer` são
componentes React alimentados pelo CMS: página dupla/simples, sumário, arrasto com limiar, teclado, zoom/pan/pinça,
hotspots e tela cheia; respeitam `prefers-reduced-motion` e oferecem modo simples. Nunca recortam a obra (object-contain).

## Atualização (2026-12-21): virada com dobra de papel

A pedido do Marcio, o arrasto deixou de ser uma inclinação com limiar e virou uma dobra real em 2D
(`src/components/art/flipbook-geometry.ts`): o ponto da página que o leitor segura, em qualquer lugar,
acompanha o cursor; a linha de dobra é a mediatriz entre o ponto segurado e o cursor; a folha fica presa
na lombada; o verso mostra a página seguinte; sombras acompanham a dobra. Ao soltar, uma mola com a
velocidade do gesto completa ou desfaz a virada (arremesso rápido vira mesmo com pouco arrasto). Clique,
teclado e botões usam a mesma animação. Modo leitura simples e `prefers-reduced-motion` seguem sem animação.
Sem dependência nova: só transform/clip-path escritos direto no DOM a cada quadro.
