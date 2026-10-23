// One pricing rule, used by the billing screen and re-checked by the server.

export type PriceType = "retail" | "wholesale" | "special" | "custom";
export type BillMode = "retail" | "wholesale";

export type SaleType = "both" | "retail" | "wholesale";

export type PricedProduct = {
  saleType: SaleType;
  retailPrice: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
};

/** Is this product sold on a bill of this type? */
export function soldAs(product: { saleType: SaleType }, mode: BillMode): boolean {
  return product.saleType === "both" || product.saleType === mode;
}

export const SALE_TYPE_LABEL: Record<SaleType, string> = {
  both: "Retail and wholesale",
  retail: "Retail only",
  wholesale: "Wholesale only",
};

export type LineInput = {
  qty: number;
  /** Price typed in for this bill only */
  override?: number | null;
  /** Owner turned off the automatic wholesale-by-quantity price for this line */
  autoOff?: boolean;
};

/**
 * Order of priority:
 * 1. A price typed in on this bill
 * 2. The customer's saved special price
 * 3. Retail-only product -> retail price; wholesale-only product -> wholesale price
 * 4. Wholesale bill -> wholesale price
 * 5. Retail bill, quantity reached the wholesale minimum -> wholesale price
 * 6. Retail price
 */
export function resolvePrice(
  product: PricedProduct,
  line: LineInput,
  mode: BillMode,
  specialPrice?: number | null,
): { price: number; type: PriceType; auto: boolean } {
  if (line.override != null) return { price: line.override, type: "custom", auto: false };
  if (specialPrice != null) return { price: specialPrice, type: "special", auto: false };
  if (product.saleType === "retail") return { price: product.retailPrice, type: "retail", auto: false };
  if (product.saleType === "wholesale") return { price: product.wholesalePrice, type: "wholesale", auto: false };
  if (mode === "wholesale") return { price: product.wholesalePrice, type: "wholesale", auto: false };
  if (!line.autoOff && qualifiesForWholesale(product, line.qty)) {
    return { price: product.wholesalePrice, type: "wholesale", auto: true };
  }
  return { price: product.retailPrice, type: "retail", auto: false };
}

export function qualifiesForWholesale(product: PricedProduct, qty: number) {
  return product.saleType === "both" && product.wholesaleMinQty > 0 && qty >= product.wholesaleMinQty;
}

export const PRICE_LABEL: Record<PriceType, string> = {
  retail: "Retail",
  wholesale: "Wholesale",
  special: "Special",
  custom: "Changed",
};
