import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { PageHeader, Panel, StockBadge } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { stockStatus } from "@/lib/stock";
import { ProductForm } from "../product-form";
import { StockCorrection, ArchiveButton } from "./product-tools";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireOwner();
  const { id } = await params;
  const db = getDb();
  const [rows, categories, history] = await Promise.all([
    db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1),
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name)),
    db
      .select()
      .from(schema.stockEntries)
      .where(eq(schema.stockEntries.productId, id))
      .orderBy(desc(schema.stockEntries.createdAt))
      .limit(15),
  ]);
  const product = rows[0];
  if (!product) notFound();

  return (
    <>
      <PageHeader
        title={product.name}
        subtitle={product.isActive ? undefined : "Archived: hidden from billing and the public page."}
        back={{ href: "/admin/products", label: "Products" }}
        actions={<ArchiveButton id={product.id} archived={!product.isActive} />}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ProductForm product={product} categories={categories} />
        <div className="space-y-6">
          <Panel>
            <h2 className="text-lg font-semibold">Stock</h2>
            <p className="mt-2 flex items-center gap-3">
              <span className="display num text-3xl font-bold">{formatQty(product.stock)}</span>
              <span className="text-muted">{product.unit}</span>
            </p>
            <div className="mt-2">
              <StockBadge status={stockStatus(product.stock, product.lowStockLevel)} />
            </div>
            <StockCorrection id={product.id} current={product.stock} />
          </Panel>
          <Panel>
            <h2 className="text-lg font-semibold">Stock history</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No stock added yet. Sales reduce stock automatically.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-3 py-2">
                    <span>
                      <span className="block">{h.note || h.supplier || "Stock in"}</span>
                      <span className="block text-muted">{formatDateTime(h.createdAt)}</span>
                    </span>
                    <span className="text-right">
                      <span className={`num block font-semibold ${h.qty < 0 ? "text-bad" : "text-ok"}`}>
                        {h.qty > 0 ? "+" : ""}
                        {formatQty(h.qty)}
                      </span>
                      {h.costPrice ? <span className="num block text-muted">{formatMoney(h.costPrice)}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
