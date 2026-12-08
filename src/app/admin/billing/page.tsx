import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { customersWithBalance } from "@/lib/queries";
import { BillingScreen } from "./billing-screen";

export const metadata: Metadata = { title: "New bill" };

export default async function BillingPage({ searchParams }: PageProps<"/admin/billing">) {
  const user = await requireUser();
  const sp = await searchParams;
  const db = getDb();
  const p = schema.products;
  const [products, customers] = await Promise.all([
    db
      .select({
        id: p.id,
        name: p.name,
        unit: p.unit,
        category: schema.categories.name,
        saleType: p.saleType,
        barcode: p.barcode,
        retailPrice: p.retailPrice,
        wholesalePrice: p.wholesalePrice,
        wholesaleMinQty: p.wholesaleMinQty,
        stock: p.stock,
      })
      .from(p)
      .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
      .where(eq(p.isActive, true))
      .orderBy(asc(p.name)),
    customersWithBalance(db),
  ]);

  return (
    <>
      <h1 className="sr-only">New bill</h1>
      <BillingScreen
        products={products}
        customers={customers}
        initialCustomerId={typeof sp.customer === "string" ? sp.customer : undefined}
        initialScan={typeof sp.scan === "string" ? sp.scan : undefined}
        canLinkBarcodes={user.role === "owner"}
      />
    </>
  );
}
