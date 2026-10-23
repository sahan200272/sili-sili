"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { endSession, hasAnyUser, hashPassword, startSession, verifyPassword } from "@/lib/auth";
import { newId } from "@/lib/id";
import { echo, type FormEcho } from "@/lib/form";

export type AuthState = FormEcho & { error?: string };

export async function setupOwner(_: AuthState, form: FormData): Promise<AuthState> {
  // Only allowed while there are no users at all
  if (await hasAnyUser()) redirect("/login");

  const name = String(form.get("name") ?? "").trim();
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (!name) return { error: "Enter your name.", ...echo(form, ["password", "confirm"]) };
  if (!/^[a-z0-9_.]{3,30}$/.test(username))
    return { error: "Username must be 3–30 letters, numbers, dots or underscores.", ...echo(form, ["password", "confirm"]) };
  if (password.length < 8) return { error: "Password must be at least 8 characters.", ...echo(form, ["password", "confirm"]) };
  if (password !== confirm) return { error: "The two passwords don't match.", ...echo(form, ["password", "confirm"]) };

  const id = newId();
  await getDb()
    .insert(schema.users)
    .values({ id, name, username, passwordHash: await hashPassword(password), role: "owner" });
  await startSession(id);
  redirect("/admin");
}

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password.", ...echo(form, ["password", "confirm"]) };

  const rows = await getDb()
    .select()
    .from(schema.users)
    .where(eq(schema.users.username, username))
    .limit(1);
  const user = rows[0];
  // Always run a hash check so wrong usernames take the same time as wrong passwords
  const ok = user
    ? await verifyPassword(password, user.passwordHash)
    : (await hashPassword(password), false);
  if (!user || !ok) return { error: "Username or password is wrong.", ...echo(form, ["password", "confirm"]) };

  await startSession(user.id);
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
