import { Suspense } from "react";
import { db, schema } from "@/lib/db";
import { pageUser } from "@/lib/cms/page-guard";
import { ActionForm } from "@/components/cms/ActionForm";
import { Button, Check, CmsHeader, Field, Section } from "@/components/cms/ui";
import { getSettingUncached } from "@/modules/content/settings";
import type { ShippingTable } from "@/modules/commerce/service";
import { formatMoney } from "@/lib/money";
import { config } from "@/lib/config";
import { flagAction, shippingAction } from "./actions";

const FLAGS = [["commerce.checkout", "Checkout online (Stripe). Exige chaves configuradas, termos revisados e frete definido."]] as const;

async function Settings() {
  await pageUser("admin:users");
  const [shipping, flags] = await Promise.all([getSettingUncached<ShippingTable>("commerce.shipping", null), db.select().from(schema.featureFlags)]);
  const cfg = config();
  return (
    <>
      <Section title="Frete (Brasil)" description="Sem tabela de frete, a cotação é recusada e a obra fica sob consulta: nada de frete surpresa.">
        <p className="mb-3 text-sm">Atual: {shipping ? `${formatMoney(shipping.flatMinor)} fixo${shipping.freeAboveMinor != null ? `, grátis acima de ${formatMoney(shipping.freeAboveMinor)}` : ""}` : "não configurado"}</p>
        <ActionForm action={shippingAction} className="grid gap-3 md:grid-cols-4">
          <Field label="Frete fixo (R$)" name="flat" inputMode="decimal" />
          <Field label="Grátis acima de (R$, opcional)" name="freeAbove" inputMode="decimal" />
          <div className="pt-6"><Check name="disable" label="Remover tabela" /></div>
          <div className="self-end"><Button variant="secondary">Salvar</Button></div>
        </ActionForm>
      </Section>
      <Section title="Feature flags" description="Desligadas por padrão. Ativação real exige autorização do owner.">
        {FLAGS.map(([key, desc]) => {
          const f = flags.find((x) => x.key === key);
          return (
            <ActionForm key={key} action={flagAction.bind(null, key)} className="flex flex-wrap items-center gap-4 border-b border-line py-3" confirm="Alterar esta flag?">
              <input type="hidden" name="description" value={desc} />
              <div className="min-w-64 flex-1"><p className="font-mono text-sm">{key}</p><p className="text-xs text-muted">{desc}</p></div>
              <Check name="enabled" label="Ativa" defaultChecked={f?.enabled} />
              <Check name="confirm" label="Confirmo" />
              <Button variant="secondary" disabled={key === "commerce.checkout" && !cfg.stripeConfigured}>Salvar</Button>
            </ActionForm>
          );
        })}
      </Section>
      <Section title="Usuários e papéis" description="P0: owner único criado por linha de comando (pnpm owner:create). Convites de equipe com papéis granulares estão no backlog (autorização granular já aplicada no servidor).">
        <p className="text-sm text-muted">Modo Stripe: {cfg.STRIPE_MODE}. Live exige STRIPE_LIVE_APPROVED=yes.</p>
      </Section>
    </>
  );
}

export default function Page() {
  return <><CmsHeader title="Configurações" /><Suspense fallback={<p>Carregando…</p>}><Settings /></Suspense></>;
}
