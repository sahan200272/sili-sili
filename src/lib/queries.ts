import "server-only";
import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { schema } from "@/db";

// Written out in full: inside a single-table select Drizzle leaves column names
// unqualified, which would make "id" point at the ledger instead of the customer.
export function balanceExpr() {
  return sql<number>`coalesce((select sum("l"."amount") from "ledger" "l" where "l"."customer_id" = "customers"."id"), 0)`;
}

export async function customersWithBalance(db: Db) {
  return db
    .select({
      id: schema.customers.id,
      name: schema.customers.name,
      phone: schema.customers.phone,
      shopName: schema.customers.shopName,
      type: schema.customers.type,
      balance: balanceExpr(),
    })
    .from(schema.customers)
    .orderBy(asc(schema.customers.name));
}

export async function customerBalance(db: Db, customerId: string): Promise<number> {
  const r = await db
    .select({ b: sql<number>`coalesce(sum(${schema.ledger.amount}), 0)` })
    .from(schema.ledger)
    .where(eq(schema.ledger.customerId, customerId));
  return r[0]?.b ?? 0;
}

/** Totals for completed bills between two timestamps */
export async function salesSummary(db: Db, from: number, to: number) {
  const s = schema.sales;
  const r = await db
    .select({
      bills: sql<number>`count(*)`,
      total: sql<number>`coalesce(sum(${s.total}), 0)`,
      retail: sql<number>`coalesce(sum(case when ${s.mode} = 'retail' then ${s.total} else 0 end), 0)`,
      wholesale: sql<number>`coalesce(sum(case when ${s.mode} = 'wholesale' then ${s.total} else 0 end), 0)`,
      retailBills: sql<number>`coalesce(sum(case when ${s.mode} = 'retail' then 1 else 0 end), 0)`,
      wholesaleBills: sql<number>`coalesce(sum(case when ${s.mode} = 'wholesale' then 1 else 0 end), 0)`,
      cost: sql<number>`coalesce(sum(${s.costTotal}), 0)`,
      cashPaid: sql<number>`coalesce(sum(${s.cashPaid}), 0)`,
      credit: sql<number>`coalesce(sum(${s.creditAmount}), 0)`,
      discount: sql<number>`coalesce(sum(${s.discount}), 0)`,
    })
    .from(s)
    .where(and(eq(s.status, "completed"), gte(s.createdAt, from), lt(s.createdAt, to)));
  const x = r[0];
  return { ...x, profit: x.total - x.cost };
}

/** Credit payments received between two timestamps (positive number) */
export async function paymentsReceived(db: Db, from: number, to: number) {
  const l = schema.ledger;
  const r = await db
    .select({ v: sql<number>`coalesce(-sum(${l.amount}), 0)` })
    .from(l)
    .where(and(eq(l.type, "payment"), gte(l.createdAt, from), lt(l.createdAt, to)));
  return r[0]?.v ?? 0;
}

export async function totalOwed(db: Db) {
  const r = await db.all<{ v: number }>(
    sql`select coalesce(sum(b), 0) as v from (select sum(amount) as b from ledger group by customer_id having sum(amount) > 0)`,
  );
  return r[0]?.v ?? 0;
}

export async function lowStock(db: Db, limit = 8) {
  const p = schema.products;
  return db
    .select({ id: p.id, name: p.name, unit: p.unit, stock: p.stock, lowStockLevel: p.lowStockLevel })
    .from(p)
    .where(and(eq(p.isActive, true), lte(p.stock, sql`max(${p.lowStockLevel}, 0)`)))
    .orderBy(asc(p.stock))
    .limit(limit);
}

export async function bestSellers(db: Db, from: number, to: number, limit = 10) {
  const i = schema.saleItems;
  const s = schema.sales;
  return db
    .select({
      name: i.productName,
      unit: i.unit,
      qty: sql<number>`sum(${i.qty})`,
      revenue: sql<number>`sum(${i.lineTotal})`,
      profit: sql<number>`sum(${i.lineTotal}) - sum(round(${i.qty} * ${i.costPrice}))`,
    })
    .from(i)
    .innerJoin(s, eq(s.id, i.saleId))
    .where(and(eq(s.status, "completed"), gte(s.createdAt, from), lt(s.createdAt, to)))
    .groupBy(i.productName, i.unit)
    .orderBy(desc(sql`sum(${i.lineTotal})`))
    .limit(limit);
}

/** Per-day totals (Sri Lanka days) between two timestamps */
export async function dailyTotals(db: Db, from: number, to: number) {
  const s = schema.sales;
  // 19800000 ms = 5h30m, Sri Lanka's offset from UTC
  const day = sql<number>`((${s.createdAt} + 19800000) / 86400000)`;
  return db
    .select({
      day,
      bills: sql<number>`count(*)`,
      retail: sql<number>`coalesce(sum(case when ${s.mode} = 'retail' then ${s.total} else 0 end), 0)`,
      wholesale: sql<number>`coalesce(sum(case when ${s.mode} = 'wholesale' then ${s.total} else 0 end), 0)`,
      total: sql<number>`sum(${s.total})`,
      profit: sql<number>`sum(${s.total}) - sum(${s.costTotal})`,
    })
    .from(s)
    .where(and(eq(s.status, "completed"), gte(s.createdAt, from), lt(s.createdAt, to)))
    .groupBy(day)
    .orderBy(desc(day));
}

/** Every product sold between two times: quantity (split retail / wholesale), amount and profit */
export async function productsSold(db: Db, from: number, to: number) {
  const i = schema.saleItems;
  const s = schema.sales;
  return db
    .select({
      name: i.productName,
      unit: i.unit,
      qty: sql<number>`sum(${i.qty})`,
      retailQty: sql<number>`sum(case when ${s.mode} = 'retail' then ${i.qty} else 0 end)`,
      wholesaleQty: sql<number>`sum(case when ${s.mode} = 'wholesale' then ${i.qty} else 0 end)`,
      amount: sql<number>`sum(${i.lineTotal})`,
      profit: sql<number>`sum(${i.lineTotal}) - sum(round(${i.qty} * ${i.costPrice}))`,
    })
    .from(i)
    .innerJoin(s, eq(s.id, i.saleId))
    .where(and(eq(s.status, "completed"), gte(s.createdAt, from), lt(s.createdAt, to)))
    .groupBy(i.productName, i.unit)
    .orderBy(asc(i.productName));
}

/** Everything for one day's summary (screen, printed slip and WhatsApp message) */
export async function daySummary(db: Db, dayStartMs: number) {
  const to = dayStartMs + 86_400_000;
  const [totals, products, paidBack, cancelled] = await Promise.all([
    salesSummary(db, dayStartMs, to),
    productsSold(db, dayStartMs, to),
    paymentsReceived(db, dayStartMs, to),
    db
      .select({ n: sql<number>`count(*)` })
      .from(schema.sales)
      .where(and(eq(schema.sales.status, "void"), gte(schema.sales.createdAt, dayStartMs), lt(schema.sales.createdAt, to))),
  ]);
  return {
    totals,
    products,
    paidBack,
    cancelled: cancelled[0]?.n ?? 0,
    /** Cash that should be in the drawer from today's bills and credit payments */
    cashIn: totals.cashPaid + paidBack,
  };
}

export type DaySummary = Awaited<ReturnType<typeof daySummary>>;
