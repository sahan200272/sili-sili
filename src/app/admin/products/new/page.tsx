import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireOwner();
  const categories = await getDb()
    .select()
    .from(schema.categories)
    .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name));
  return (
    <>
      <PageHeader title="Add product" back={{ href: "/admin/products", label: "Products" }} />
      <ProductForm categories={categories} />
    </>
  );
}
