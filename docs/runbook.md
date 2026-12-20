# Runbook

## Rotina
- Saúde: `GET /api/health` (verifica banco). Jobs: `/api/jobs/run` com `Authorization: Bearer $CRON_SECRET`.
- CMS → Loja → Webhooks mostra eventos Stripe com erro; reprocessar roda pelo próximo job.
- CMS → Auditoria registra login, MFA, publicações, preços, estornos e exports.

## Incidentes
| Sintoma | Ação |
|---|---|
| Pedido pago mas "pendente" | Ver webhook na Stripe (entregue? 2xx?). Rodar jobs. Nunca marcar pago à mão sem conferir o PaymentIntent na Stripe. |
| Obra aparece como reservada há muito tempo | Rodar jobs (expira reservas confirmando com a Stripe). |
| Conteúdo publicado não atualiza | Republicar invalida o cache; em último caso, redeploy. |
| Suspeita de vazamento de sessão | Revogar todas: `delete from sessions;` (tokens opacos guardados como hash). Todos fazem login + MFA de novo. |
| Rotação de `TOKEN_ENCRYPTION_KEY` | Exige recadastro de MFA dos usuários (segredos TOTP cifrados com a chave antiga). |

## Rollback
- App: "Promote" de um deploy anterior na Vercel. Migrations são aditivas (expand/contract); não reverter dados financeiros.
- Banco: restore point-in-time do Neon para um branch, validar, depois promover.
- DNS: restaurar os registros anotados antes da troca.

## Backups
Neon mantém histórico (PITR) conforme plano. Exportar mensalmente o acervo (CMS → CSVs) e guardar os originais fora do site.
