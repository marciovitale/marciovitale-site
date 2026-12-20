export type ArtworkTitleFields = {
  originalTitle: string | null;
  curatorialTitle: string | null;
  curatorialTitleApprovedAt: Date | string | null;
  provisionalTitle: string | null;
};

/** Título público: original > curatorial aprovado > designação provisória > "Sem título". */
export function displayTitle(a: ArtworkTitleFields): string {
  if (a.originalTitle) return a.originalTitle;
  if (a.curatorialTitle && a.curatorialTitleApprovedAt) return a.curatorialTitle;
  if (a.provisionalTitle) return a.provisionalTitle;
  return "Sem título";
}

export function formatDimensions(widthMm: number | null, heightMm: number | null): string | null {
  if (!widthMm || !heightMm) return null;
  const cm = (mm: number) => (mm / 10).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${cm(widthMm)} × ${cm(heightMm)} cm`;
}

export type Availability = "not_for_sale" | "inquiry_only" | "available" | "reserved" | "sold_out" | "withdrawn";

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  not_for_sale: "Acervo — não está à venda",
  inquiry_only: "Sob consulta",
  available: "Disponível",
  reserved: "Reservada",
  sold_out: "Vendida",
  withdrawn: "Indisponível",
};

/**
 * Disponibilidade derivada de oferta + estoque. Compra só é liberada quando há SKU ativo,
 * venda aprovada, preço ativo e unidade disponível.
 */
export function deriveAvailability(input: {
  sku: { active: boolean; saleApproved: boolean; inquiryOnly: boolean } | null;
  hasActivePrice: boolean;
  unitStates: string[];
}): Availability {
  const { sku, hasActivePrice, unitStates } = input;
  if (!sku || !sku.active) return "not_for_sale";
  if (unitStates.length > 0 && unitStates.every((s) => s === "withdrawn")) return "withdrawn";
  if (unitStates.length > 0 && unitStates.every((s) => s === "sold" || s === "withdrawn")) return "sold_out";
  if (sku.inquiryOnly || !sku.saleApproved || !hasActivePrice) return "inquiry_only";
  if (unitStates.includes("available")) return "available";
  if (unitStates.includes("reserved")) return "reserved";
  return "sold_out";
}
