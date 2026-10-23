"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner, requireUser } from "@/lib/auth";
import { newId } from "@/lib/id";
import { formatMoney, parseMoney } from "@/lib/money";
import { echo, type FormEcho } from "@/lib/form";

export type CustomerState = FormEcho & { error?: string; ok?: string };

type CustomerFields = { name: string; phone: string | null; shopName: string | null; type: "retail" | "wholesale"; notes: string | null };

function readCustomer(form: FormData): CustomerFields | string {
  const name = String(form.get("name") ?? "").trim();
  if (!name) return "Enter the customer's name.";
  const phone = String(form.get("phone") ?? "").replace(/[^\d+]/g, "") || null;
  if (phone && phone.replace(/\D/g, "").length < 9) return "Phone number looks too short.";
  const type = form.get("type") === "wholesale" ? "wholesale" : "retail";
  return {
    name,
    phone,
    shopName: String(form.get("shopName") ?? "").trim() || null,
    type,
    notes: String(form.get("notes") ?? "").trim() || null,
  };
}

/** Used by the customer form page */
export async function saveCustomer(_: CustomerState, form: FormData): Promise<CustomerState> {
  await requireOwner();
  const fields = readCustomer(form);
  if (typeof fields === "string") return { error: fields, ...echo(form) };
  const db = getDb();
  const id = String(form.get("id") ?? "");
  if (id) {
    await db.update(schema.customers).set(fields).where(eq(schema.customers.id, id));
    revalidatePath(`/admin/customers/${id}`);
    revalidatePath("/admin/customers");
    redirect(`/admin/customers/${id}`);
  }
  const openingText = String(form.get("opening") ?? "").trim();
  const opening = openingText ? parseMoney(openingText) : 0;
  if (opening == null) return { error: "Money they already owe must be a number.", ...echo(form) };

  const nid = newId();
  await db.insert(schema.customers).values({ id: nid, ...fields });
  if (opening !== 0) {
    await db.insert(schema.ledger).values({
      id: newId(),
      customerId: nid,
      type: "adjustment",
      amount: opening,
      note: "Opening balance",
    });
  }
  revalidatePath("/admin/customers");
  redirect(`/admin/customers/${nid}`);
}

/** Quick add from the billing screen; returns the new customer instead of redirecting */
export async function quickAddCustomer(input: {
  name: string;
  phone: string;
  type: "retail" | "wholesale";
}): Promise<{ error?: string; customer?: { id: string; name: string; phone: string | null; type: "retail" | "wholesale"; balance: number } }> {
  await requireUser();
  const form = new FormData();
  form.set("name", input.name);
  form.set("phone", input.phone);
  form.set("type", input.type);
  const fields = readCustomer(form);
  if (typeof fields === "string") return { error: fields };
  const id = newId();
  await getDb().insert(schema.customers).values({ id, ...fields });
  revalidatePath("/admin/customers");
  return { customer: { id, name: fields.name, phone: fields.phone, type: fields.type, balance: 0 } };
}

export async function getCustomerPrices(customerId: string): Promise<Record<string, number>> {
  await requireUser();
  const rows = await getDb()
    .select({ productId: schema.customerPrices.productId, price: schema.customerPrices.price })
    .from(schema.customerPrices)
    .where(eq(schema.customerPrices.customerId, customerId));
  return Object.fromEntries(rows.map((r) => [r.productId, r.price]));
}

export async function recordPayment(_: CustomerState, form: FormData): Promise<CustomerState> {
  await requireUser();
  const customerId = String(form.get("customerId") ?? "");
  const kind = String(form.get("kind") ?? "payment");
  const amount = parseMoney(String(form.get("amount") ?? ""));
  const note = String(form.get("note") ?? "").trim() || null;
  if (!customerId) return { error: "Customer missing." };
  if (amount == null || amount <= 0) return { error: "Enter an amount greater than zero.", ...echo(form) };

  // payment reduces what they owe; "charge" adds to it (e.g. old debt from the notebook)
  const isPayment = kind !== "charge";
  await getDb()
    .insert(schema.ledger)
    .values({
      id: newId(),
      customerId,
      type: isPayment ? "payment" : "adjustment",
      amount: isPayment ? -amount : amount,
      note: note ?? (isPayment ? null : "Added to balance"),
    });
  revalidatePath(`/admin/customers/${customerId}`);
  revalidatePath("/admin/customers");
  revalidatePath("/admin");
  return {
    ok: isPayment ? `Payment of ${formatMoney(amount)} recorded.` : `${formatMoney(amount)} added to the balance.`,
    key: Date.now(),
  };
}

export async function setSpecialPrice(_: CustomerState, form: FormData): Promise<CustomerState> {
  await requireOwner();
  const customerId = String(form.get("customerId") ?? "");
  const productId = String(form.get("productId") ?? "");
  const price = parseMoney(String(form.get("price") ?? ""));
  if (!productId) return { error: "Choose a product.", ...echo(form) };
  if (price == null || price < 0) return { error: "Enter the special price.", ...echo(form) };
  await upsertSpecialPrice(customerId, productId, price);
  revalidatePath(`/admin/customers/${customerId}`);
  return { ok: "Special price saved.", key: Date.now() };
}

export async function removeSpecialPrice(customerId: string, productId: string) {
  await requireOwner();
  await getDb()
    .delete(schema.customerPrices)
    .where(and(eq(schema.customerPrices.customerId, customerId), eq(schema.customerPrices.productId, productId)));
  revalidatePath(`/admin/customers/${customerId}`);
}

async function upsertSpecialPrice(customerId: string, productId: string, price: number) {
  await getDb()
    .insert(schema.customerPrices)
    .values({ id: newId(), customerId, productId, price })
    .onConflictDoUpdate({
      target: [schema.customerPrices.customerId, schema.customerPrices.productId],
      set: { price },
    });
}

export async function deleteCustomer(id: string) {
  await requireOwner();
  // Bills keep the customer's name; their credit history is removed with them
  await getDb().delete(schema.customers).where(eq(schema.customers.id, id));
  revalidatePath("/admin/customers");
  redirect("/admin/customers");
}
