import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser, hasAnyUser } from "@/lib/auth";
import { AuthShell } from "../auth-shell";
import { LoginForm } from "./login-form";

// Reads the live database on every request
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  if (!(await hasAnyUser())) redirect("/setup");
  if (await getCurrentUser()) redirect("/admin");
  return (
    <AuthShell title="Log in" intro="Manage products, bills and customers.">
      <LoginForm />
    </AuthShell>
  );
}
