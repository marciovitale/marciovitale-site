"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AddToCart({ skuId }: { skuId: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function add() {
    setState("busy");
    const res = await fetch("/api/v1/cart/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skuId, quantity: 1 }) }).catch(() => null);
    if (res?.ok) {
      router.push("/carrinho");
      return;
    }
    const body = await res?.json().catch(() => null);
    setState("error");
    setMsg(body?.error?.message ?? "Não foi possível adicionar agora.");
  }
  return (
    <div>
      <button type="button" onClick={add} disabled={state === "busy"} className="w-full rounded bg-navy px-6 py-3 font-medium text-white disabled:opacity-60 sm:w-auto">
        {state === "busy" ? "Adicionando…" : "Comprar esta obra"}
      </button>
      <p role="status" aria-live="polite" className="mt-2 text-sm text-red-700">{msg}</p>
    </div>
  );
}
