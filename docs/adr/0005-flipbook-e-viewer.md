# ADR 0005 — Flipbook e visualizador de obra recriados em React

**Status:** aceito

O flipbook HTML original é só referência de layout (não servimos JS bruto). `FlipbookViewer` e `ArtViewer` são
componentes React alimentados pelo CMS: página dupla/simples, sumário, arrasto com limiar, teclado, zoom/pan/pinça,
hotspots e tela cheia; respeitam `prefers-reduced-motion` e oferecem modo simples. Nunca recortam a obra (object-contain).
