"use server";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/auth";

/** Cancel a bill made by mistake: puts the stock back and removes its credit. */
export async function voidSale(id: string): Promise<{ error?: string }> {
  await requireOwner();
  const db = getDb();
  const sale = (await db.select().from(schema.sales).where(eq(schema.sales.id, id)).limit(1))[0];
  if (!sale) return { error: "Bill not found." };
  if (sale.status === "void") return { error: "This bill is already cancelled." };
  const items = await db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, id));
  const now = Date.now();
  await db.batch([
    db.update(schema.sales).set({ status: "void" }).where(eq(schema.sales.id, id)),
    db.delete(schema.ledger).where(eq(schema.ledger.saleId, id)),
    ...items
      .filter((i) => i.productId)
      .map((i) =>
        db
          .update(schema.products)
          .set({ stock: sql`${schema.products.stock} + ${i.qty}`, updatedAt: now })
          .where(eq(schema.products.id, i.productId!)),
      ),
  ] as unknown as Parameters<typeof db.batch>[0]);
  revalidatePath(`/admin/sales/${id}`);
  revalidatePath("/admin/sales");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
  if (sale.customerId) revalidatePath(`/admin/customers/${sale.customerId}`);
  return {};
}
