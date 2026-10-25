import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime, toDateKey } from "@/lib/time";

export const dynamic = "force-dynamic";

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function toCsv(rows: unknown[][]): string {
  // BOM so Excel opens it as UTF-8
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
const rs = (cents: number) => (cents / 100).toFixed(2);

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "owner") return new Response("Not allowed", { status: 403 });
  const db = getDb();
  const format = new URL(req.url).searchParams.get("format") ?? "json";
  const stamp = toDateKey(Date.now());

  if (format === "csv") {
    const rows = await db
      .select({ sale: schema.sales, item: schema.saleItems })
      .from(schema.saleItems)
      .innerJoin(schema.sales, eq(schema.sales.id, schema.saleItems.saleId))
      .orderBy(asc(schema.sales.billNo));
    const body = toCsv([
      ["Bill", "Date", "Status", "Type", "Customer", "Product", "Qty", "Unit", "Unit price", "Price used", "Line total", "Cost", "Bill total", "On credit"],
      ...rows.map(({ sale, item }) => [
        sale.billNo,
        formatDateTime(sale.createdAt),
        sale.status,
        sale.mode,
        sale.customerName ?? "",
        item.productName,
        item.qty,
        item.unit,
        rs(item.unitPrice),
        item.priceType,
        rs(item.lineTotal),
        rs(Math.round(item.qty * item.costPrice)),
        rs(sale.total),
        rs(sale.creditAmount),
      ]),
    ]);
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="sili-sili-sales-${stamp}.csv"`,
      },
    });
  }

  if (format === "products") {
    const rows = await db
      .select({ p: schema.products, cat: schema.categories.name })
      .from(schema.products)
      .leftJoin(schema.categories, eq(schema.categories.id, schema.products.categoryId))
      .orderBy(asc(schema.products.name));
    const body = toCsv([
      ["Product", "Barcode", "Category", "Unit", "Sold as", "Retail price", "Wholesale price", "Wholesale from qty", "Cost price", "Stock", "Low stock level", "Public", "Active"],
      ...rows.map(({ p, cat }) => [
        p.name,
        p.barcode ?? "",
        cat ?? "",
        p.unit,
        p.saleType === "both" ? "retail and wholesale" : `${p.saleType} only`,
        rs(p.retailPrice),
        rs(p.wholesalePrice),
        p.wholesaleMinQty,
        rs(p.costPrice),
        p.stock,
        p.lowStockLevel,
        p.isPublic ? "yes" : "no",
        p.isActive ? "yes" : "no",
      ]),
    ]);
    return new Response(body, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="sili-sili-products-${stamp}.csv"`,
      },
    });
  }

  // Full backup: every table except logins (passwords and sessions)
  const [categories, products, stockEntries, customers, customerPrices, ledger, sales, saleItems] = await Promise.all([
    db.select().from(schema.categories),
    db.select().from(schema.products),
    db.select().from(schema.stockEntries),
    db.select().from(schema.customers),
    db.select().from(schema.customerPrices),
    db.select().from(schema.ledger),
    db.select().from(schema.sales),
    db.select().from(schema.saleItems),
  ]);
  const body = JSON.stringify(
    {
      app: "sili-sili",
      version: 1,
      exportedAt: new Date().toISOString(),
      note: "Money values are in cents (12550 = Rs 125.50). Times are Unix milliseconds.",
      tables: { categories, products, stockEntries, customers, customerPrices, ledger, sales, saleItems },
    },
    null,
    1,
  );
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="sili-sili-backup-${stamp}.json"`,
    },
  });
}
