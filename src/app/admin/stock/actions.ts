"use server";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/auth";
import { newId } from "@/lib/id";
import { parseMoney, parseQty, formatQty } from "@/lib/money";
import { echo, type FormEcho } from "@/lib/form";

export type StockState = FormEcho & { error?: string; ok?: string };

export async function addStock(_: StockState, form: FormData): Promise<StockState> {
  await requireOwner();
  const db = getDb();
  const productId = String(form.get("productId") ?? "");
  const qty = parseQty(String(form.get("qty") ?? ""));
  const costRaw = String(form.get("costPrice") ?? "").trim();
  const cost = costRaw === "" ? null : parseMoney(costRaw);
  const supplier = String(form.get("supplier") ?? "").trim() || null;
  const note = String(form.get("note") ?? "").trim() || null;

  if (!productId) return { error: "Choose a product.", ...echo(form) };
  if (qty == null || qty <= 0) return { error: "Enter how many came in.", ...echo(form) };
  if (costRaw !== "" && (cost == null || cost < 0)) return { error: "Enter a valid cost price, or leave it empty.", ...echo(form) };

  const rows = await db.select().from(schema.products).where(eq(schema.products.id, productId)).limit(1);
  const p = rows[0];
  if (!p) return { error: "Product not found." };

  await db.batch([
    db
      .update(schema.products)
      .set({
        stock: sql`${schema.products.stock} + ${qty}`,
        // A new cost price from the supplier becomes the product's cost price
        ...(cost != null && { costPrice: cost }),
        updatedAt: Date.now(),
      })
      .where(eq(schema.products.id, productId)),
    db.insert(schema.stockEntries).values({ id: newId(), productId, qty, costPrice: cost, supplier, note }),
  ]);
  revalidatePath("/admin/stock");
  revalidatePath("/admin/products");
  revalidatePath("/");
  return { ok: `Added ${formatQty(qty)} ${p.unit} of ${p.name}.`, key: Date.now() };
}
