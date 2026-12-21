"use server";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { bool, guarded, invalidate, str, type ActionState } from "@/lib/cms/actions";
import { setSetting } from "@/modules/content/settings";

export async function shippingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("admin:users", async (u) => {
      if (bool(fd, "disable")) {
        await setSetting("commerce.shipping", null);
      } else {
        const toMinor = (k: string) => {
          const v = str(fd, k, 20).replace(/\./g, "").replace(",", ".");
          if (v === "") return undefined;
          const n = Math.round(Number(v) * 100);
          if (!Number.isSafeInteger(n) || n < 0) throw new Error(`Valor inválido em ${k}`);
          return n;
        };
        const flatMinor = toMinor("flat");
        if (flatMinor === undefined) throw new Error("Informe o valor do frete.");
        await setSetting("commerce.shipping", { currency: "BRL", flatMinor, freeAboveMinor: toMinor("freeAbove"), countries: ["BR"] });
      }
      await audit({ actorId: u.userId, action: "settings.shipping", entityType: "site_settings", entityId: "commerce.shipping" });
    });
    return { message: "Tabela de frete salva." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}

export async function flagAction(key: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("admin:users", async (u) => {
      const enabled = bool(fd, "enabled");
      if (!bool(fd, "confirm")) throw new Error("Confirme a alteração.");
      if (enabled && key.startsWith("commerce.") && !u.roles.includes("OWNER")) throw new Error("Só o proprietário (OWNER) pode ligar recursos de venda.");
      await db.insert(schema.featureFlags).values({ key, enabled, description: str(fd, "description", 300) }).onConflictDoUpdate({ target: schema.featureFlags.key, set: { enabled, updatedAt: new Date() } });
      await audit({ actorId: u.userId, action: "flag.set", entityType: "feature_flag", entityId: key, diff: { enabled } });
    });
    invalidate("settings");
    return { message: "Flag atualizada." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
