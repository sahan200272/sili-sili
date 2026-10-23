"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/auth";
import { newId } from "@/lib/id";
import { parseMoney, parseQty } from "@/lib/money";
import type { SaleType } from "@/lib/pricing";
import { echo, type FormEcho } from "@/lib/form";

export type ProductState = FormEcho & { error?: string; fieldErrors?: Record<string, string>; ok?: string };

function str(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

async function resolveCategory(form: FormData): Promise<string | null> {
  const db = getDb();
  const newName = str(form, "newCategory");
  if (newName) {
    const existing = await db
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(sql`lower(${schema.categories.name}) = lower(${newName})`)
      .limit(1);
    if (existing[0]) return existing[0].id;
    const id = newId();
    await db.insert(schema.categories).values({ id, name: newName });
    return id;
  }
  const id = str(form, "categoryId");
  return id || null;
}

export async function saveProduct(_: ProductState, form: FormData): Promise<ProductState> {
  await requireOwner();
  const db = getDb();
  const id = str(form, "id");
  const errors: Record<string, string> = {};

  const name = str(form, "name");
  if (!name) errors.name = "Enter a product name.";

  const unit = str(form, "unit") || "piece";
  const rawType = str(form, "saleType");
  const saleType: SaleType = rawType === "retail" || rawType === "wholesale" ? rawType : "both";
  const sellsRetail = saleType !== "wholesale";
  const sellsWholesale = saleType !== "retail";

  // Only the price(s) the product is sold at are required
  let retailPrice = sellsRetail ? parseMoney(str(form, "retailPrice")) : null;
  if (sellsRetail && (retailPrice == null || retailPrice < 0)) errors.retailPrice = "Enter the retail price.";
  let wholesalePrice = sellsWholesale ? parseMoney(str(form, "wholesalePrice")) : null;
  if (sellsWholesale && (wholesalePrice == null || wholesalePrice < 0))
    errors.wholesalePrice = "Enter the wholesale price.";
  // The unused price keeps a copy so older screens and reports never see an empty price
  if (!sellsWholesale) wholesalePrice = retailPrice;
  if (!sellsRetail) retailPrice = wholesalePrice;
  const costPrice = str(form, "costPrice") === "" ? 0 : parseMoney(str(form, "costPrice"));
  if (costPrice == null || costPrice < 0) errors.costPrice = "Enter a valid cost price, or leave it empty.";
  const wholesaleMinQty =
    saleType !== "both" || str(form, "wholesaleMinQty") === "" ? 0 : parseQty(str(form, "wholesaleMinQty"));
  if (wholesaleMinQty == null || wholesaleMinQty < 0) errors.wholesaleMinQty = "Enter a quantity, or leave it empty.";
  const lowStockLevel = str(form, "lowStockLevel") === "" ? 0 : parseQty(str(form, "lowStockLevel"));
  if (lowStockLevel == null || lowStockLevel < 0) errors.lowStockLevel = "Enter a quantity, or leave it empty.";
  const openingStock = str(form, "stock") === "" ? 0 : parseQty(str(form, "stock"));
  if (!id && (openingStock == null || openingStock < 0)) errors.stock = "Enter the current stock, or leave it empty.";

  if (Object.keys(errors).length) return { error: "Check the highlighted fields.", fieldErrors: errors, ...echo(form) };

  // Same name twice is almost always a mistake
  const dup = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .where(
      and(
        sql`lower(${schema.products.name}) = lower(${name})`,
        id ? ne(schema.products.id, id) : undefined,
      ),
    )
    .limit(1);
  if (dup[0]) return { error: "A product with this name already exists.", fieldErrors: { name: "Name already used." }, ...echo(form) };

  const categoryId = await resolveCategory(form);
  const values = {
    name,
    unit,
    categoryId,
    saleType,
    retailPrice: retailPrice!,
    wholesalePrice: wholesalePrice!,
    costPrice: costPrice!,
    wholesaleMinQty: wholesaleMinQty!,
    lowStockLevel: lowStockLevel!,
    isPublic: form.get("isPublic") === "on",
    updatedAt: Date.now(),
  };

  if (id) {
    await db.update(schema.products).set(values).where(eq(schema.products.id, id));
  } else {
    const pid = newId();
    const insertProduct = db.insert(schema.products).values({ id: pid, ...values, stock: openingStock! });
    if (openingStock! > 0) {
      await db.batch([
        insertProduct,
        db.insert(schema.stockEntries).values({
          id: newId(),
          productId: pid,
          qty: openingStock!,
          costPrice: costPrice || null,
          note: "Opening stock",
        }),
      ]);
    } else {
      await insertProduct;
    }
  }
  revalidatePath("/admin/products");
  revalidatePath("/");
  redirect("/admin/products");
}

export async function setArchived(id: string, archived: boolean) {
  await requireOwner();
  await getDb()
    .update(schema.products)
    .set({ isActive: !archived, updatedAt: Date.now() })
    .where(eq(schema.products.id, id));
  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/");
}

/** Set the stock to the real counted number; records the difference as a correction. */
export async function correctStock(_: ProductState, form: FormData): Promise<ProductState> {
  await requireOwner();
  const db = getDb();
  const id = str(form, "id");
  const counted = parseQty(str(form, "counted"));
  if (counted == null || counted < 0) return { error: "Enter the counted quantity.", ...echo(form) };
  const rows = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
  const p = rows[0];
  if (!p) return { error: "Product not found." };
  const diff = Math.round((counted - p.stock) * 1000) / 1000;
  if (diff === 0) return { ok: "Stock is already correct.", key: Date.now() };
  await db.batch([
    db
      .update(schema.products)
      .set({ stock: sql`${schema.products.stock} + ${diff}`, updatedAt: Date.now() })
      .where(eq(schema.products.id, id)),
    db.insert(schema.stockEntries).values({
      id: newId(),
      productId: id,
      qty: diff,
      note: str(form, "note") || "Stock count correction",
    }),
  ]);
  revalidatePath(`/admin/products/${id}`);
  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: `Stock set to ${counted}.`, key: Date.now() };
}
