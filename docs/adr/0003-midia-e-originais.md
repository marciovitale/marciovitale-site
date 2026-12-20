# ADR 0003 — Mídia, originais privados e importação

**Status:** aceito

- Todo asset nasce `private` e `approved=false`, com SHA-256. Só aparece no site quando: aprovado, direitos `cleared`,
  visibilidade `public`, e a obra/conteúdo está publicado. As queries públicas filtram isso no servidor.
- Derivados públicos vão para Vercel Blob (`BLOB_READ_WRITE_TOKEN`); sem token, em dev ficam em `public/uploads-dev/` (ignorado no Git).
- Originais em alta resolução e PDFs-fonte ficam em `private-import/` (fora do Git). O upload para um storage privado
  em produção está **pendente** (ver STATUS); até lá o commit da importação referencia o arquivo local.
- Importação: dry-run com manifest imutável; nomes de anexos do PDF nunca viram caminho (saneados e numerados);
  dedupe exato por SHA; idempotência por `(sha256, arquivo-fonte#localizador)`.
