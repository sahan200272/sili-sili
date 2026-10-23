"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { newId } from "@/lib/id";
import { lineTotal } from "@/lib/money";
import { resolvePrice, type BillMode } from "@/lib/pricing";

export type SaleLineInput = {
  productId: string;
  qty: number;
  override?: number | null;
  autoOff?: boolean;
  /** Save the typed price as this customer's special price */
  saveSpecial?: boolean;
};

export type SaleInput = {
  mode: BillMode;
  customerId: string | null;
  lines: SaleLineInput[];
  discount: number; // cents
  cashPaid: number; // cents, the part of the total paid now
  cashReceived: number; // cents, money handed over (for change)
  note?: string;
};

export type SaleResult = { error?: string; saleId?: string; billNo?: number };

const isInt = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n);

export async function createSale(input: SaleInput): Promise<SaleResult> {
  await requireUser();
  const db = getDb();

  // ---- validate the shape ----
  if (input.mode !== "retail" && input.mode !== "wholesale") return { error: "Choose retail or wholesale." };
  if (!Array.isArray(input.lines) || input.lines.length === 0) return { error: "Add at least one item." };
  if (input.lines.length > 200) return { error: "Too many items on one bill." };
  for (const l of input.lines) {
    if (typeof l.qty !== "number" || !Number.isFinite(l.qty) || l.qty <= 0) return { error: "Every quantity must be more than zero." };
    if (l.override != null && (!isInt(l.override) || l.override < 0)) return { error: "A changed price is not valid." };
  }
  if (!isInt(input.discount) || input.discount < 0) return { error: "Discount is not valid." };
  if (!isInt(input.cashPaid) || input.cashPaid < 0) return { error: "Amount paid is not valid." };
  if (!isInt(input.cashReceived) || input.cashReceived < 0) return { error: "Cash received is not valid." };

  // ---- load products, customer and special prices from the database ----
  const ids = [...new Set(input.lines.map((l) => l.productId))];
  const products = await db.select().from(schema.products).where(inArray(schema.products.id, ids));
  const byId = new Map(products.map((p) => [p.id, p]));
  if (byId.size !== ids.length) return { error: "A product on this bill no longer exists. Remove it and try again." };

  let customer: typeof schema.customers.$inferSelect | undefined;
  let special = new Map<string, number>();
  if (input.customerId) {
    customer = (await db.select().from(schema.customers).where(eq(schema.customers.id, input.customerId)).limit(1))[0];
    if (!customer) return { error: "That customer no longer exists." };
    const sp = await db
      .select()
      .from(schema.customerPrices)
      .where(and(eq(schema.customerPrices.customerId, customer.id), inArray(schema.customerPrices.productId, ids)));
    special = new Map(sp.map((s) => [s.productId, s.price]));
  }

  // ---- price every line with the same rule the screen uses ----
  const saleId = newId();
  const items = input.lines.map((l) => {
    const p = byId.get(l.productId)!;
    const qty = Math.round(l.qty * 1000) / 1000;
    const { price, type } = resolvePrice(p, { qty, override: l.override, autoOff: l.autoOff }, input.mode, special.get(p.id));
    return {
      id: newId(),
      saleId,
      productId: p.id,
      productName: p.name,
      unit: p.unit,
      qty,
      unitPrice: price,
      priceType: type,
      costPrice: p.costPrice,
      lineTotal: lineTotal(qty, price),
      saveSpecial: !!(l.saveSpecial && l.override != null && customer),
    };
  });

  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  if (input.discount > subtotal) return { error: "Discount can't be more than the bill." };
  const total = subtotal - input.discount;
  const cashPaid = Math.min(input.cashPaid, total);
  const creditAmount = total - cashPaid;
  if (creditAmount > 0 && !customer) return { error: "Choose a customer to put this bill on credit." };
  const costTotal = items.reduce((s, i) => s + Math.round(i.qty * i.costPrice), 0);
  const now = Date.now();

  // ---- write everything in one batch (all or nothing) ----
  const stmts = [
    db.insert(schema.sales).values({
      id: saleId,
      billNo: sql`(select coalesce(max(${schema.sales.billNo}), 0) + 1 from ${schema.sales})`,
      mode: input.mode,
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? null,
      subtotal,
      discount: input.discount,
      total,
      cashPaid,
      creditAmount,
      cashReceived: Math.max(input.cashReceived, 0),
      costTotal,
      note: input.note?.trim() || null,
      createdAt: now,
    }),
    ...items.map((i) =>
      db.insert(schema.saleItems).values({
        id: i.id,
        saleId: i.saleId,
        productId: i.productId,
        productName: i.productName,
        unit: i.unit,
        qty: i.qty,
        unitPrice: i.unitPrice,
        priceType: i.priceType,
        costPrice: i.costPrice,
        lineTotal: i.lineTotal,
      }),
    ),
    ...items.map((i) =>
      db
        .update(schema.products)
        .set({ stock: sql`${schema.products.stock} - ${i.qty}`, updatedAt: now })
        .where(eq(schema.products.id, i.productId)),
    ),
    ...(creditAmount > 0 && customer
      ? [
          db.insert(schema.ledger).values({
            id: newId(),
            customerId: customer.id,
            type: "sale" as const,
            amount: creditAmount,
            saleId,
            createdAt: now,
          }),
        ]
      : []),
    ...items
      .filter((i) => i.saveSpecial)
      .map((i) =>
        db
          .insert(schema.customerPrices)
          .values({ id: newId(), customerId: customer!.id, productId: i.productId, price: i.unitPrice })
          .onConflictDoUpdate({
            target: [schema.customerPrices.customerId, schema.customerPrices.productId],
            set: { price: i.unitPrice },
          }),
      ),
  ];
  await db.batch(stmts as unknown as Parameters<typeof db.batch>[0]);

  const saved = await db.select({ billNo: schema.sales.billNo }).from(schema.sales).where(eq(schema.sales.id, saleId)).limit(1);

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/sales");
  revalidatePath("/");
  if (customer) revalidatePath(`/admin/customers/${customer.id}`);
  return { saleId, billNo: saved[0]?.billNo };
}
