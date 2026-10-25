import Link from "next/link";
import type { Metadata } from "next";
import { and, asc, eq, inArray, isNull, like, lte, or, sql } from "drizzle-orm";
import { Plus, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Empty, LinkButton, PageHeader, StockBadge, inputClass } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { stockStatus } from "@/lib/stock";
import { cn } from "@/lib/cn";
import { SALE_TYPE_LABEL } from "@/lib/pricing";

export const metadata: Metadata = { title: "Products" };

// Retail / Wholesale tabs: a product sold both ways appears in both
const TYPES = [
  { key: "", label: "All" },
  { key: "retail", label: "Retail" },
  { key: "wholesale", label: "Wholesale" },
] as const;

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
  const type = sp.type === "retail" || sp.type === "wholesale" ? sp.type : "";
  const p = schema.products;

  const db = getDb();
  const [categories, rows, typeCounts] = await Promise.all([
    db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name)),
    db
      .select({
        id: p.id,
        name: p.name,
        unit: p.unit,
        barcode: p.barcode,
        saleType: p.saleType,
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
          q ? or(like(p.name, `%${q}%`), eq(p.barcode, q.replace(/[\s-]/g, "").toUpperCase())) : undefined,
          cat === "none" ? isNull(p.categoryId) : cat ? eq(p.categoryId, cat) : undefined,
          filter === "low" ? lte(p.stock, sql`max(${p.lowStockLevel}, 0)`) : undefined,
          type ? inArray(p.saleType, ["both", type]) : undefined,
        ),
      )
      .orderBy(asc(p.name))
      .limit(500),
    db
      .select({ saleType: p.saleType, n: sql<number>`count(*)` })
      .from(p)
      .where(eq(p.isActive, true))
      .groupBy(p.saleType),
  ]);
  const countOf = (t: string) => typeCounts.find((c) => c.saleType === t)?.n ?? 0;
  const tabCount = {
    "": countOf("both") + countOf("retail") + countOf("wholesale"),
    retail: countOf("both") + countOf("retail"),
    wholesale: countOf("both") + countOf("wholesale"),
  };

  const href = (patch: Record<string, string>) => {
    const next = new URLSearchParams({
      ...(q && { q }),
      ...(cat && { cat }),
      ...(filter && { f: filter }),
      ...(type && { type }),
      ...patch,
    });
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

      <nav aria-label="Retail or wholesale" className="mb-3 grid grid-cols-3 gap-1 rounded-panel bg-surface p-1 ring-1 ring-line">
        {TYPES.map((t) => {
          const active = type === t.key;
          return (
            <Link
              key={t.key}
              href={href({ type: t.key })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center justify-center gap-2 rounded-[0.75rem] font-display font-bold",
                active
                  ? t.key === "retail"
                    ? "bg-retail text-white"
                    : t.key === "wholesale"
                      ? "bg-whole text-white"
                      : "bg-ink text-white"
                  : t.key === "retail"
                    ? "text-retail-deep hover:bg-retail-soft"
                    : t.key === "wholesale"
                      ? "text-whole-deep hover:bg-whole-soft"
                      : "text-ink hover:bg-paper",
              )}
            >
              {t.label}
              <span className={cn("num text-sm font-sans font-semibold", active ? "text-white/80" : "text-muted")}>
                {tabCount[t.key]}
              </span>
            </Link>
          );
        })}
      </nav>

      <form className="relative mb-3" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by name, or scan a barcode"
          aria-label="Search products"
          className={cn(inputClass, "pl-10")}
        />
        {cat && <input type="hidden" name="cat" value={cat} />}
        {filter && <input type="hidden" name="f" value={filter} />}
        {type && <input type="hidden" name="type" value={type} />}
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
        q || cat || filter || type ? (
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
                  {r.barcode && <p className="num text-xs text-muted">Barcode {r.barcode}</p>}
                  {r.saleType !== "both" && (
                    <span
                      className={cn(
                        "mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
                        r.saleType === "retail" ? "bg-retail-soft text-retail-deep" : "bg-whole-soft text-whole-deep",
                      )}
                    >
                      {SALE_TYPE_LABEL[r.saleType]}
                    </span>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StockBadge status={stockStatus(r.stock, r.lowStockLevel)} />
                    <span className="num text-sm text-muted">
                      {formatQty(r.stock)} {r.unit}
                    </span>
                  </div>
                </div>
                <div className="num shrink-0 text-right text-sm">
                  {type ? (
                    // One tab, one price: big and easy to read
                    <>
                      <p className={cn("font-display text-lg font-bold", type === "retail" ? "text-retail-deep" : "text-whole-deep")}>
                        {formatMoney(type === "retail" ? r.retailPrice : r.wholesalePrice)}
                      </p>
                      <p className="text-xs text-muted">per {r.unit}</p>
                      {type === "wholesale" && r.saleType === "both" && r.wholesaleMinQty > 0 && (
                        <p className="text-xs text-muted">from {formatQty(r.wholesaleMinQty)} on retail bills</p>
                      )}
                    </>
                  ) : (
                    <>
                      {r.saleType !== "wholesale" && (
                        <p>
                          <span className="text-muted">Retail </span>
                          <span className="font-semibold text-retail-deep">{formatMoney(r.retailPrice)}</span>
                        </p>
                      )}
                      {r.saleType !== "retail" && (
                        <p>
                          <span className="text-muted">Wholesale </span>
                          <span className="font-semibold text-whole-deep">{formatMoney(r.wholesalePrice)}</span>
                        </p>
                      )}
                      {r.saleType === "both" && r.wholesaleMinQty > 0 && (
                        <p className="text-xs text-muted">from {formatQty(r.wholesaleMinQty)}</p>
                      )}
                    </>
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
