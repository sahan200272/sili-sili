import { sql } from "drizzle-orm";
import {
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/*
 * Money is stored in cents (integer) to avoid rounding errors: Rs 125.50 -> 12550.
 * Quantities are REAL because some items are sold by kg.
 * Timestamps are unix milliseconds.
 */

const id = () => text("id").primaryKey();
const createdAt = () =>
  integer("created_at")
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

// ---------- Auth ----------

export const users = sqliteTable("users", {
  id: id(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  // "owner" now; "staff" can be added later without schema changes
  role: text("role", { enum: ["owner", "staff"] }).notNull().default("owner"),
  createdAt: createdAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    // SHA-256 of the cookie token, so a leaked DB can't be used to log in
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// ---------- Catalog ----------

export const categories = sqliteTable("categories", {
  id: id(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
});

export const products = sqliteTable(
  "products",
  {
    id: id(),
    name: text("name").notNull(),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    unit: text("unit").notNull().default("piece"),
    // How the product is sold. For "retail" only the retail price is used,
    // for "wholesale" only the wholesale price. The unused price column holds a copy.
    saleType: text("sale_type", { enum: ["both", "retail", "wholesale"] })
      .notNull()
      .default("both"),
    retailPrice: integer("retail_price").notNull(), // cents
    wholesalePrice: integer("wholesale_price").notNull(), // cents
    // Retail bills switch to wholesale price automatically from this qty. 0 = never.
    wholesaleMinQty: real("wholesale_min_qty").notNull().default(0),
    costPrice: integer("cost_price").notNull().default(0), // cents
    stock: real("stock").notNull().default(0),
    lowStockLevel: real("low_stock_level").notNull().default(0),
    // Printed barcode, as the scanner types it. Optional, never shared by two products.
    barcode: text("barcode"),
    isPublic: integer("is_public", { mode: "boolean" }).notNull().default(true),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: createdAt(),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [
    index("products_category_idx").on(t.categoryId),
    index("products_name_idx").on(t.name),
    uniqueIndex("products_barcode_unique").on(t.barcode),
  ],
);

export const stockEntries = sqliteTable(
  "stock_entries",
  {
    id: id(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    qty: real("qty").notNull(), // positive = stock in, negative = correction
    costPrice: integer("cost_price"), // cents per unit, if known
    supplier: text("supplier"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("stock_entries_product_idx").on(t.productId),
    index("stock_entries_created_idx").on(t.createdAt),
  ],
);

// ---------- Customers & credit ----------

export const customers = sqliteTable(
  "customers",
  {
    id: id(),
    name: text("name").notNull(),
    phone: text("phone"),
    shopName: text("shop_name"),
    type: text("type", { enum: ["retail", "wholesale"] })
      .notNull()
      .default("retail"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("customers_name_idx").on(t.name)],
);

// Fixed special price a known customer always gets for a product
export const customerPrices = sqliteTable(
  "customer_prices",
  {
    id: id(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    price: integer("price").notNull(), // cents
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("customer_prices_unique").on(t.customerId, t.productId)],
);

/*
 * Credit book. Balance = SUM(amount).
 *   sale on credit -> +amount (customer owes more)
 *   payment        -> -amount
 *   adjustment     -> either sign (opening balance, corrections)
 */
export const ledger = sqliteTable(
  "ledger",
  {
    id: id(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    type: text("type", { enum: ["sale", "payment", "adjustment"] }).notNull(),
    amount: integer("amount").notNull(), // cents
    saleId: text("sale_id"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("ledger_customer_idx").on(t.customerId),
    index("ledger_created_idx").on(t.createdAt),
  ],
);

// ---------- Sales ----------

export const sales = sqliteTable(
  "sales",
  {
    id: id(),
    billNo: integer("bill_no").notNull().unique(),
    mode: text("mode", { enum: ["retail", "wholesale"] }).notNull(),
    customerId: text("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name"), // snapshot for the bill
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull(),
    cashPaid: integer("cash_paid").notNull().default(0), // part of total paid now
    creditAmount: integer("credit_amount").notNull().default(0), // part added to credit book
    cashReceived: integer("cash_received").notNull().default(0), // money handed over (for change)
    costTotal: integer("cost_total").notNull().default(0),
    note: text("note"),
    status: text("status", { enum: ["completed", "void"] })
      .notNull()
      .default("completed"),
    createdAt: createdAt(),
  },
  (t) => [
    index("sales_created_idx").on(t.createdAt),
    index("sales_customer_idx").on(t.customerId),
  ],
);

export const saleItems = sqliteTable(
  "sale_items",
  {
    id: id(),
    saleId: text("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: text("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    productName: text("product_name").notNull(),
    unit: text("unit").notNull(),
    qty: real("qty").notNull(),
    unitPrice: integer("unit_price").notNull(), // cents
    // which price was used, so reports and bills can show it
    priceType: text("price_type", {
      enum: ["retail", "wholesale", "special", "custom"],
    }).notNull(),
    costPrice: integer("cost_price").notNull().default(0),
    lineTotal: integer("line_total").notNull(),
  },
  (t) => [
    index("sale_items_sale_idx").on(t.saleId),
    index("sale_items_product_idx").on(t.productId),
  ],
);

export type Product = typeof products.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type SaleItem = typeof saleItems.$inferSelect;
