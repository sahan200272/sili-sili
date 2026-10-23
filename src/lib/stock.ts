export type StockStatus = "in" | "low" | "out";

export function stockStatus(stock: number, lowLevel: number): StockStatus {
  if (stock <= 0) return "out";
  if (lowLevel > 0 && stock <= lowLevel) return "low";
  return "in";
}

export const STOCK_LABEL: Record<StockStatus, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
};
