"use server";
import { revalidatePath } from "next/cache";
import { and, eq, ne, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { hashPassword, requireOwner, requireUser, verifyPassword } from "@/lib/auth";
import { newId } from "@/lib/id";

export type SettingsState = { error?: string; ok?: string; key?: number };

export async function changePassword(_: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const db = getDb();
  const row = (await db.select().from(schema.users).where(eq(schema.users.id, user.id)).limit(1))[0];
  if (!row || !(await verifyPassword(current, row.passwordHash))) return { error: "Current password is wrong." };
  if (next.length < 8) return { error: "New password must be at least 8 characters." };
  if (next !== confirm) return { error: "The two new passwords don't match." };
  await db.update(schema.users).set({ passwordHash: await hashPassword(next) }).where(eq(schema.users.id, user.id));
  return { ok: "Password changed.", key: Date.now() };
}

export async function addCategory(_: SettingsState, form: FormData): Promise<SettingsState> {
  await requireOwner();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Enter a category name." };
  const db = getDb();
  const exists = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(sql`lower(${schema.categories.name}) = lower(${name})`)
    .limit(1);
  if (exists[0]) return { error: "That category already exists." };
  const max = await db.select({ m: sql<number>`coalesce(max(${schema.categories.sortOrder}), 0)` }).from(schema.categories);
  await db.insert(schema.categories).values({ id: newId(), name, sortOrder: (max[0]?.m ?? 0) + 1 });
  revalidatePath("/admin/settings");
  return { ok: `Added ${name}.`, key: Date.now() };
}

export async function renameCategory(id: string, name: string): Promise<{ error?: string }> {
  await requireOwner();
  const n = name.trim();
  if (!n) return { error: "Name can't be empty." };
  const db = getDb();
  const clash = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(and(sql`lower(${schema.categories.name}) = lower(${n})`, ne(schema.categories.id, id)))
    .limit(1);
  if (clash[0]) return { error: "Another category already has that name." };
  await db.update(schema.categories).set({ name: n }).where(eq(schema.categories.id, id));
  revalidatePath("/admin/settings");
  revalidatePath("/");
  return {};
}

export async function moveCategory(id: string, dir: -1 | 1) {
  await requireOwner();
  const db = getDb();
  const all = await db.select().from(schema.categories).orderBy(schema.categories.sortOrder, schema.categories.name);
  const i = all.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await db.batch(
    all.map((c, k) => db.update(schema.categories).set({ sortOrder: k + 1 }).where(eq(schema.categories.id, c.id))) as unknown as Parameters<
      typeof db.batch
    >[0],
  );
  revalidatePath("/admin/settings");
  revalidatePath("/");
}

export async function deleteCategory(id: string) {
  await requireOwner();
  // Products in it simply become "no category"
  await getDb().delete(schema.categories).where(eq(schema.categories.id, id));
  revalidatePath("/admin/settings");
  revalidatePath("/admin/products");
  revalidatePath("/");
}
