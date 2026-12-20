/** Valores monetários sempre em centavos inteiros (minor units). */
export const MAX_MINOR = 100_000_000_000; // 1 bilhão em BRL

export function assertMinor(value: number, label = "valor"): number {
  if (!Number.isSafeInteger(value) || value < 0 || value >= MAX_MINOR) {
    throw new RangeError(`${label} inválido: ${value}`);
  }
  return value;
}

export function sumMinor(values: number[]): number {
  return assertMinor(values.reduce((acc, v) => acc + assertMinor(v), 0), "soma");
}

export function multiplyMinor(unit: number, qty: number): number {
  if (!Number.isSafeInteger(qty) || qty <= 0) throw new RangeError(`quantidade inválida: ${qty}`);
  return assertMinor(assertMinor(unit) * qty, "subtotal");
}

export function orderTotal(p: { subtotal: number; shipping: number; tax: number; discount: number }): number {
  const total = p.subtotal + p.shipping + p.tax - p.discount;
  if (p.discount > p.subtotal) throw new RangeError("desconto maior que subtotal");
  return assertMinor(total, "total");
}

export function formatMoney(minor: number, currency = "BRL", locale = "pt-BR"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(minor / 100);
}
