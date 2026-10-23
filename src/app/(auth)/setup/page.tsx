import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { hasAnyUser } from "@/lib/auth";
import { AuthShell } from "../auth-shell";
import { SetupForm } from "./setup-form";

// Reads the live database on every request
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Set up" };

export default async function SetupPage() {
  if (await hasAnyUser()) redirect("/login");
  return (
    <AuthShell
      title="Create the owner account"
      intro="This page appears only once. After this, everyone has to log in."
    >
      <SetupForm />
    </AuthShell>
  );
}
