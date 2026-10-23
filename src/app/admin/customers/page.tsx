import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { customersWithBalance } from "@/lib/queries";
import { Empty, LinkButton, ModeTag, PageHeader, inputClass } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const owing = sp.f === "owing";
  const all = await customersWithBalance(getDb());
  const digits = q.replace(/\D/g, "");
  const list = all.filter(
    (c) =>
      (!owing || c.balance > 0) &&
      (!q || c.name.toLowerCase().includes(q) || c.shopName?.toLowerCase().includes(q) || (digits.length >= 3 && c.phone?.includes(digits))),
  );
  const totalOwed = all.reduce((s, c) => s + Math.max(c.balance, 0), 0);
  const owingCount = all.filter((c) => c.balance > 0).length;

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle={
          totalOwed > 0 ? (
            <>
              {owingCount} {owingCount === 1 ? "customer owes" : "customers owe"}{" "}
              <span className="num font-semibold text-bad">{formatMoney(totalOwed)}</span> in total
            </>
          ) : (
            "Nobody owes money right now"
          )
        }
        actions={
          <LinkButton href="/admin/customers/new">
            <Plus className="size-5" aria-hidden /> Add customer
          </LinkButton>
        }
      />
      <form className="relative mb-3" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input name="q" defaultValue={q} placeholder="Name, shop or phone" aria-label="Search customers" className={cn(inputClass, "pl-10")} />
        {owing && <input type="hidden" name="f" value="owing" />}
      </form>
      <div className="mb-4 flex gap-2">
        {[
          ["", "All"],
          ["owing", "Owes money"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/customers${k || q ? "?" : ""}${new URLSearchParams({ ...(k && { f: k }), ...(q && { q }) })}`}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-semibold",
              (k === "owing") === owing ? "border-ink bg-ink text-white" : "border-line-strong bg-surface",
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        all.length === 0 ? (
          <Empty title="No customers yet">
            <p>Add regular and wholesale customers to give credit and special prices.</p>
          </Empty>
        ) : (
          <Empty title="No customer matches" />
        )
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/admin/customers/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                <span className="min-w-0">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
                    <ModeTag mode={c.type} />
                    {c.shopName}
                    {c.phone && <span className="num">{c.phone}</span>}
                  </span>
                </span>
                {c.balance !== 0 && (
                  <span className="num shrink-0 text-right">
                    <span className="block text-xs text-muted">{c.balance > 0 ? "Owes" : "Advance"}</span>
                    <span className={cn("font-semibold", c.balance > 0 ? "text-bad" : "text-ok")}>
                      {formatMoney(Math.abs(c.balance))}
                    </span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
