"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartColumn,
  House,
  Menu,
  Package,
  PackagePlus,
  ReceiptText,
  ScrollText,
  Settings,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { BagMark } from "@/components/brand";
import { SHOP } from "@/config/shop";
import { logout } from "../(auth)/actions";

type Item = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const MAIN: Item[] = [
  { href: "/admin", label: "Home", icon: House, exact: true },
  { href: "/admin/billing", label: "New bill", icon: ReceiptText },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/customers", label: "Customers", icon: Users },
];

const MORE: Item[] = [
  { href: "/admin/sales", label: "Bills", icon: ScrollText },
  { href: "/admin/stock", label: "Stock in", icon: PackagePlus },
  { href: "/admin/reports", label: "Reports", icon: ChartColumn },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function isActive(path: string, item: Item) {
  return item.exact ? path === item.href : path === item.href || path.startsWith(item.href + "/");
}

export function AdminNav({ userName }: { userName: string }) {
  const path = usePathname();
  const moreActive = path === "/admin/more" || MORE.some((i) => isActive(path, i));

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
        <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
          <BagMark className="size-9" />
          <span className="font-display text-lg font-bold leading-tight">{SHOP.shortName}</span>
        </Link>
        <nav className="flex-1 space-y-0.5 px-3" aria-label="Main">
          {[...MAIN, ...MORE].map((item) => (
            <SideLink key={item.href} item={item} active={isActive(path, item)} />
          ))}
          <div className="my-3 border-t border-line" />
          <SideLink item={{ href: "/", label: "Public page", icon: Store }} active={false} />
        </nav>
        <div className="border-t border-line px-5 py-4 text-sm">
          <p className="font-semibold">{userName}</p>
          <form action={logout}>
            <button className="mt-1 text-muted hover:text-ink hover:underline">Log out</button>
          </form>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <BagMark className="size-7" />
        <span className="font-display font-bold">{SHOP.shortName}</span>
      </header>

      {/* Phone bottom bar */}
      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface lg:hidden"
      >
        {MAIN.map((item) => (
          <TabLink key={item.href} item={item} active={isActive(path, item)} />
        ))}
        <TabLink item={{ href: "/admin/more", label: "More", icon: Menu }} active={moreActive} />
      </nav>
    </>
  );
}

function SideLink({ item, active }: { item: Item; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-field px-3 py-2.5 font-semibold",
        active ? "bg-retail-soft text-retail-deep" : "text-muted hover:bg-paper hover:text-ink",
      )}
    >
      <Icon className="size-5" aria-hidden />
      {item.label}
    </Link>
  );
}

function TabLink({ item, active }: { item: Item; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
        active ? "text-retail" : "text-muted",
      )}
    >
      <Icon className="size-6" aria-hidden strokeWidth={active ? 2.4 : 1.8} />
      {item.label}
    </Link>
  );
}
