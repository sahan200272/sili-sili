import Link from "next/link";
import type { Metadata } from "next";
import { and, asc, eq, isNull, like, lte, sql } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Empty, LinkButton, PageHeader, StockBadge, inputClass } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { stockStatus } from "@/lib/stock";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Products" };

const FILTERS = [
  { key: "", label: "All" },
  { key: "low", label: "Low or out" },
  { key: "archived", label: "Archived" },
] as const;

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const cat = typeof sp.cat === "string" ? sp.cat : "";
  const filter = typeof sp.f === "string" ? sp.f : "";
  const p = schema.products;

  const db = getDb();
  const [categories, rows] = await Promise.all([
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name)),
    db
      .select({
        id: p.id,
        name: p.name,
        unit: p.unit,
        retailPrice: p.retailPrice,
        wholesalePrice: p.wholesalePrice,
        wholesaleMinQty: p.wholesaleMinQty,
        stock: p.stock,
        lowStockLevel: p.lowStockLevel,
        isPublic: p.isPublic,
        categoryName: schema.categories.name,
      })
      .from(p)
      .leftJoin(schema.categories, eq(schema.categories.id, p.categoryId))
      .where(
        and(
          eq(p.isActive, filter !== "archived"),
          q ? like(p.name, `%${q}%`) : undefined,
          cat === "none" ? isNull(p.categoryId) : cat ? eq(p.categoryId, cat) : undefined,
          filter === "low" ? lte(p.stock, sql`max(${p.lowStockLevel}, 0)`) : undefined,
        ),
      )
      .orderBy(asc(p.name))
      .limit(500),
  ]);

  const href = (patch: Record<string, string>) => {
    const next = new URLSearchParams({ ...(q && { q }), ...(cat && { cat }), ...(filter && { f: filter }), ...patch });
    for (const [k, v] of [...next]) if (!v) next.delete(k);
    const s = next.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${rows.length} ${rows.length === 1 ? "product" : "products"}`}
        actions={
          <LinkButton href="/admin/products/new">
            <Plus className="size-5" aria-hidden /> Add product
          </LinkButton>
        }
      />

      <form className="relative mb-3" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search products"
          aria-label="Search products"
          className={cn(inputClass, "pl-10")}
        />
        {cat && <input type="hidden" name="cat" value={cat} />}
        {filter && <input type="hidden" name="f" value={filter} />}
      </form>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => (
          <Chip key={f.key} href={href({ f: f.key })} active={filter === f.key}>
            {f.label}
          </Chip>
        ))}
        <span className="mx-1 w-px shrink-0 bg-line" aria-hidden />
        <Chip href={href({ cat: "" })} active={!cat}>
          All categories
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} href={href({ cat: c.id })} active={cat === c.id}>
            {c.name}
          </Chip>
        ))}
      </div>

      {rows.length === 0 ? (
        q || cat || filter ? (
          <Empty title="No products match">Try another search or filter.</Empty>
        ) : (
          <Empty title="No products yet">
            <p>Add your first product to start billing.</p>
            <LinkButton href="/admin/products/new" className="mt-4">
              Add product
            </LinkButton>
          </Empty>
        )
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/products/${r.id}`} className="flex gap-3 px-4 py-3 hover:bg-paper">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-sm text-muted">
                    {r.categoryName ?? "No category"}
                    {!r.isPublic && " (hidden from public)"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StockBadge status={stockStatus(r.stock, r.lowStockLevel)} />
                    <span className="num text-sm text-muted">
                      {formatQty(r.stock)} {r.unit}
                    </span>
                  </div>
                </div>
                <div className="num shrink-0 text-right text-sm">
                  <p>
                    <span className="text-muted">Retail </span>
                    <span className="font-semibold text-retail-deep">{formatMoney(r.retailPrice)}</span>
                  </p>
                  <p>
                    <span className="text-muted">Wholesale </span>
                    <span className="font-semibold text-whole-deep">{formatMoney(r.wholesalePrice)}</span>
                  </p>
                  {r.wholesaleMinQty > 0 && (
                    <p className="text-xs text-muted">from {formatQty(r.wholesaleMinQty)}</p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold",
        active ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink hover:bg-paper",
      )}
    >
      {children}
    </Link>
  );
}
