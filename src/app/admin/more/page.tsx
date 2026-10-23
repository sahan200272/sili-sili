import Link from "next/link";
import type { Metadata } from "next";
import { ChartColumn, PackagePlus, ScrollText, Settings, Store, type LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { logout } from "../../(auth)/actions";

export const metadata: Metadata = { title: "More" };

const LINKS: { href: string; label: string; desc: string; icon: LucideIcon }[] = [
  { href: "/admin/sales", label: "Bills", desc: "Every bill, newest first", icon: ScrollText },
  { href: "/admin/stock", label: "Stock in", desc: "Record new stock from suppliers", icon: PackagePlus },
  { href: "/admin/reports", label: "Reports", desc: "Sales, profit and best sellers", icon: ChartColumn },
  { href: "/admin/settings", label: "Settings", desc: "Password, categories and backup", icon: Settings },
  { href: "/", label: "Public page", desc: "What customers see", icon: Store },
];

export default async function MorePage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="More" />
      <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
        {LINKS.map(({ href, label, desc, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-4 px-4 py-4 hover:bg-paper">
              <Icon className="size-6 text-retail" aria-hidden />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-muted">{desc}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <form action={logout} className="mt-6">
        <p className="mb-2 text-sm text-muted">Logged in as {user.name}</p>
        <button className="min-h-11 rounded-field border border-line-strong bg-surface px-4 font-semibold">Log out</button>
      </form>
    </>
  );
}
