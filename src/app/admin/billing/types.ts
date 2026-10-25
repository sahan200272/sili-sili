export type BillProduct = {
  id: string;
  name: string;
  unit: string;
  category: string | null;
  saleType: "both" | "retail" | "wholesale";
  barcode: string | null;
  retailPrice: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
  stock: number;
};

export type BillCustomer = {
  id: string;
  name: string;
  phone: string | null;
  type: "retail" | "wholesale";
  balance: number;
};

export type Line = {
  productId: string;
  qty: number;
  /** what's typed in the qty box, so "1." or "" don't jump around while typing */
  qtyText: string;
  override: number | null;
  autoOff: boolean;
  saveSpecial: boolean;
};

export type PayMethod = "cash" | "credit" | "part";
