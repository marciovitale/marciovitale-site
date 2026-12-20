"use server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { guarded, optStr, str, type ActionState } from "@/lib/cms/actions";

const NEXT_FULFILLMENT: Record<string, string[]> = {
  unfulfilled: ["packing", "cancelled"],
  packing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  returned: [],
  cancelled: [],
  digital_delivered: [],
};

export async function fulfillmentAction(orderId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await guarded("commerce:orders", async (u) => {
      const to = str(fd, "to");
      const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
      if (o.paymentStatus !== "paid") throw new Error("Só pedidos com pagamento confirmado podem seguir para envio.");
      if (!NEXT_FULFILLMENT[o.fulfillmentStatus]?.includes(to)) throw new Error("Transição de envio inválida.");
      await db.update(schema.orders).set({ fulfillmentStatus: to as never, updatedAt: new Date() }).where(eq(schema.orders.id, orderId));
      await audit({ actorId: u.userId, action: "order.fulfillment", entityType: "order", entityId: orderId, diff: { from: o.fulfillmentStatus, to, tracking: optStr(fd, "tracking", 100) } });
    });
    return { message: "Envio atualizado." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro" };
  }
}
