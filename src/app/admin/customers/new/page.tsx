import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requireOwner();
  return (
    <>
      <PageHeader title="Add customer" back={{ href: "/admin/customers", label: "Customers" }} />
      <CustomerForm />
    </>
  );
}
