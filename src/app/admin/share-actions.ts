"use server";
import { asc, eq, isNotNull } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { billMessage, dayMessage } from "@/lib/messages";
import { customerBalance, daySummary } from "@/lib/queries";
import { fromDateKey } from "@/lib/time";

export type Share = { text: string; phone: string | null; to: string | null; error?: string };

/** The WhatsApp message for one bill, and the customer's phone if saved */
export async function getBillShare(saleId: string): Promise<Share> {
  await requireUser();
  const db = getDb();
  const sale = (await db.select().from(schema.sales).where(eq(schema.sales.id, saleId)).limit(1))[0];
  if (!sale) return { text: "", phone: null, to: null, error: "Bill not found." };
  const [items, customer] = await Promise.all([
    db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, saleId)).orderBy(asc(schema.saleItems.productName)),
    sale.customerId
      ? db.select().from(schema.customers).where(eq(schema.customers.id, sale.customerId)).limit(1)
      : Promise.resolve([]),
  ]);
  const balance = sale.customerId ? await customerBalance(db, sale.customerId) : 0;
  return {
    text: billMessage(sale, items, balance),
    phone: customer[0]?.phone ?? null,
    to: customer[0]?.name ?? null,
  };
}

/** The WhatsApp message for a day's summary */
export async function getDayShare(dateKey: string): Promise<Share> {
  const user = await requireUser();
  const start = fromDateKey(dateKey);
  if (start == null) return { text: "", phone: null, to: null, error: "Date not valid." };
  const summary = await daySummary(getDb(), start);
  return { text: dayMessage(start, summary, user.role === "owner"), phone: null, to: null };
}

export type PhoneContact = { id: string; name: string; shopName: string | null; phone: string };

/** Saved customers who have a phone number, for picking who to send to */
export async function getCustomerPhones(): Promise<PhoneContact[]> {
  await requireUser();
  const rows = await getDb()
    .select({
      id: schema.customers.id,
      name: schema.customers.name,
      shopName: schema.customers.shopName,
      phone: schema.customers.phone,
    })
    .from(schema.customers)
    .where(isNotNull(schema.customers.phone))
    .orderBy(asc(schema.customers.name));
  return rows.filter((r): r is PhoneContact => !!r.phone);
}
