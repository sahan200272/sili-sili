import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { SHOP } from "@/config/shop";
import { BagMark } from "@/components/brand";
import { stockStatus } from "@/lib/stock";
import { formatDateTime, requestTime } from "@/lib/time";
import { Catalog, type PublicItem } from "./catalog";

// Always show live prices and stock
export const dynamic = "force-dynamic";

export default async function PublicPage() {
  const db = getDb();
  const p = schema.products;
  const rows = await db
    .select({
      id: p.id,
      name: p.name,
      unit: p.unit,
      saleType: p.saleType,
      retailPrice: p.retailPrice,
      wholesalePrice: p.wholesalePrice,
      wholesaleMinQty: p.wholesaleMinQty,
      stock: p.stock,
      lowStockLevel: p.lowStockLevel,
      category: schema.categories.name,
      categoryOrder: schema.categories.sortOrder,
    })
    .from(p)
    .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
    .where(and(eq(p.isActive, true), eq(p.isPublic, true)))
    // Products without a category go last, under "Other items"
    .orderBy(
      sql`${schema.categories.id} is null`,
      asc(schema.categories.sortOrder),
      asc(schema.categories.name),
      asc(p.name),
    );

  // Only what customers should see: no stock counts, no cost prices
  const items: PublicItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    unit: r.unit,
    saleType: r.saleType,
    retailPrice: r.retailPrice,
    wholesalePrice: r.wholesalePrice,
    wholesaleMinQty: r.wholesaleMinQty,
    category: r.category ?? "Other items",
    status: stockStatus(r.stock, r.lowStockLevel),
  }));

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-3xl px-4 pb-6 pt-6 sm:px-6 sm:pt-12">
          <BagMark className="size-12 sm:size-14" />
          <h1 className="mt-4 text-[2.25rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
            {SHOP.name}
          </h1>
          <p className="mt-3 max-w-xl text-lg text-muted">{SHOP.tagline}</p>
          {(SHOP.phone_1 || SHOP.phone_2 || SHOP.address) && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-semibold">
              {SHOP.phone_1 && (
                <a
                  href={`tel:${SHOP.phone_1.replace(/\s/g, "")}`}
                  className="text-retail hover:underline"
                >
                  Call {SHOP.phone_1}
                </a>
              )}
              {SHOP.phone_2 && (
                <a
                  href={`tel:${SHOP.phone_2.replace(/\s/g, "")}`}
                  className="text-retail hover:underline"
                >
                  Call {SHOP.phone_2}
                </a>
              )}
              {SHOP.address && <span>{SHOP.address}</span>}
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <Catalog items={items} />
        <p className="mt-8 text-sm text-muted">
          Prices and stock as of {formatDateTime(requestTime())}. Prices may
          change; please confirm at the shop.
        </p>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-3xl justify-between px-4 py-5 text-sm text-muted sm:px-6">
          <span>{SHOP.name}</span>
          <Link href="/login" className="hover:text-ink hover:underline">
            Shop login
          </Link>
        </div>
      </footer>
    </div>
  );
}
