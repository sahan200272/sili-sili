import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../product-form";
import { cleanBarcode } from "@/lib/barcode";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage({ searchParams }: PageProps<"/admin/products/new">) {
  await requireOwner();
  const sp = await searchParams;
  const initialBarcode = typeof sp.barcode === "string" ? (cleanBarcode(sp.barcode) ?? undefined) : undefined;
  const fromBilling = sp.after === "billing";
  const categories = await getDb()
    .select()
    .from(schema.categories)
    .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name));
  return (
    <>
      <PageHeader
        title="Add product"
        back={fromBilling ? { href: "/admin/billing", label: "Back to the bill" } : { href: "/admin/products", label: "Products" }}
        subtitle={fromBilling ? "After saving, it is added to the bill." : undefined}
      />
      <ProductForm categories={categories} initialBarcode={initialBarcode} afterSave={fromBilling ? "billing" : undefined} />
    </>
  );
}
