import type { Metadata } from "next";
import { asc, desc, eq } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Empty, PageHeader, Panel } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { StockForm } from "./stock-form";

export const metadata: Metadata = { title: "Stock in" };

export default async function StockPage({ searchParams }: PageProps<"/admin/stock">) {
  await requireOwner();
  const sp = await searchParams;
  const db = getDb();
  const [products, recent] = await Promise.all([
    db
      .select({
        id: schema.products.id,
        name: schema.products.name,
        unit: schema.products.unit,
        stock: schema.products.stock,
        costPrice: schema.products.costPrice,
        barcode: schema.products.barcode,
      })
      .from(schema.products)
      .where(eq(schema.products.isActive, true))
      .orderBy(asc(schema.products.name)),
    db
      .select({
        id: schema.stockEntries.id,
        qty: schema.stockEntries.qty,
        costPrice: schema.stockEntries.costPrice,
        supplier: schema.stockEntries.supplier,
        note: schema.stockEntries.note,
        createdAt: schema.stockEntries.createdAt,
        name: schema.products.name,
        unit: schema.products.unit,
      })
      .from(schema.stockEntries)
      .innerJoin(schema.products, eq(schema.products.id, schema.stockEntries.productId))
      .orderBy(desc(schema.stockEntries.createdAt))
      .limit(30),
  ]);

  return (
    <>
      <PageHeader title="Stock in" subtitle="Record stock that arrived from a supplier. Scan a product to pick it." />
      <Panel className="mb-6">
        {products.length === 0 ? (
          <p className="text-muted">Add products first, then record stock here.</p>
        ) : (
          <StockForm products={products} initialId={typeof sp.product === "string" ? sp.product : undefined} />
        )}
      </Panel>

      <h2 className="mb-3 text-xl font-semibold">Recent stock changes</h2>
      {recent.length === 0 ? (
        <Empty title="Nothing recorded yet" />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
          {recent.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{r.name}</p>
                <p className="text-sm text-muted">
                  {[r.supplier, r.note].filter(Boolean).join(", ") || "Stock in"}
                </p>
                <p className="text-sm text-muted">{formatDateTime(r.createdAt)}</p>
              </div>
              <div className="num shrink-0 text-right">
                <p className={`font-semibold ${r.qty < 0 ? "text-bad" : "text-ok"}`}>
                  {r.qty > 0 ? "+" : ""}
                  {formatQty(r.qty)} {r.unit}
                </p>
                {r.costPrice != null && <p className="text-sm text-muted">{formatMoney(r.costPrice)} each</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
