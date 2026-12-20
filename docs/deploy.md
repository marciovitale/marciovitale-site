# Deploy (Vercel + Neon) e domínio

> Estado em 2026-12-20: Neon `marciovitale-hub` (sa-east-1, branches `main` e `preview`), projeto Vercel
> `marciovitale-site` ligado a `marciovitale/marciovitale-site` (push na `main` = deploy de produção), Blob
> `marciovitale-site-media`, domínios `www.marciovitale.com.br` (principal) e `marciovitale.com.br` (redireciona) adicionados.
> O build roda `pnpm vercel-build` = migrações + seed (uma vez por banco) + `next build`. Falta só o DNS na GoDaddy.

## 1. Neon
1. Criar projeto (região São Paulo, `aws-sa-east-1`) com branches `main` (produção) e `preview`.
2. Copiar as duas URLs de cada branch: *pooled* → `DATABASE_URL`; *direct* → `DATABASE_URL_DIRECT`.
3. `DATABASE_URL_DIRECT=… pnpm db:migrate` e `pnpm seed` (seed só cria rascunhos).
4. `pnpm owner:create -- --email <e-mail do dono>` apontando para o banco de produção.

## 2. Vercel
1. Importar o repositório (GitHub privado) como projeto Next.js.
2. Variáveis de ambiente (Production e Preview separadas), conforme `.env.example`. Gerar segredos com
   `openssl rand -base64 48` (AUTH_SECRET) e `openssl rand -base64 32` (TOKEN_ENCRYPTION_KEY, CRON_SECRET).
   `APP_URL=https://www.marciovitale.com.br` em produção. O build lê o banco (páginas pré-renderizadas), então `DATABASE_URL` precisa existir também no build.
3. Criar um Blob store e ligar ao projeto (gera `BLOB_READ_WRITE_TOKEN`).
4. Cron: `vercel.json` roda `/api/jobs/run` 1×/dia (limite do plano Hobby). No plano Pro, trocar para `*/10 * * * *`
   para agendamentos, e-mails e expiração de reservas mais rápidos (o webhook `checkout.session.expired` já libera reservas na hora).
5. Stripe (test): criar endpoint de webhook `https://<domínio>/api/webhooks/stripe` com eventos `checkout.session.*`,
   `charge.refunded`, `charge.dispute.created`; copiar o signing secret para `STRIPE_WEBHOOK_SECRET`. Ligar a flag
   `commerce.checkout` no CMS só depois de testar com cartões de teste.
6. E-mail: Resend (ou similar) com domínio autenticado (SPF/DKIM); `EMAIL_PROVIDER=resend`.

## 3. Domínio www.marciovitale.com.br (hoje na GoDaddy)
O registro pode continuar na GoDaddy; só os registros DNS mudam.
1. Na Vercel: Project → Settings → Domains → adicionar `www.marciovitale.com.br` (principal) e `marciovitale.com.br` (redirecionar para www).
2. A Vercel mostra os valores exatos a criar. Na GoDaddy (DNS → Gerenciar), tipicamente:
   - `CNAME` host `www` → o alvo `…vercel-dns…` indicado pela Vercel;
   - `A` host `@` → o IP indicado pela Vercel para o domínio raiz.
   Remover registros `A`/`CNAME` antigos de `@` e `www` que apontem para a hospedagem atual (e o "Forwarding" da GoDaddy, se houver).
   **Não mexer** em registros `MX`/`TXT` de e-mail.
3. Aguardar a verificação e o certificado SSL na Vercel. Antes de virar, anotar os registros atuais para rollback.
