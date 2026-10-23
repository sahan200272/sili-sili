import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireOwner } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../../customer-form";
import { DeleteCustomer } from "../customer-tools";

export const metadata: Metadata = { title: "Edit customer" };

export default async function EditCustomerPage({ params }: PageProps<"/admin/customers/[id]/edit">) {
  await requireOwner();
  const { id } = await params;
  const c = (await getDb().select().from(schema.customers).where(eq(schema.customers.id, id)).limit(1))[0];
  if (!c) notFound();
  return (
    <>
      <PageHeader title={`Edit ${c.name}`} back={{ href: `/admin/customers/${id}`, label: c.name }} />
      <CustomerForm customer={c} />
      <div className="mt-10 max-w-xl border-t border-line pt-6">
        <h2 className="text-lg font-semibold">Delete customer</h2>
        <p className="mt-1 text-sm text-muted">
          Their bills stay in the bill list with their name. Their credit history and special prices are deleted.
        </p>
        <DeleteCustomer id={c.id} name={c.name} />
      </div>
    </>
  );
}
