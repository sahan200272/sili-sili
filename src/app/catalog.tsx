"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { StockBadge, inputClass } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import type { StockStatus } from "@/lib/stock";
import { cn } from "@/lib/cn";

export type PublicItem = {
  id: string;
  name: string;
  unit: string;
  saleType: "both" | "retail" | "wholesale";
  retailPrice: number;
  wholesalePrice: number;
  wholesaleMinQty: number;
  category: string;
  status: StockStatus;
};

export function Catalog({ items }: { items: PublicItem[] }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [type, setType] = useState<"all" | "retail" | "wholesale">("all");
  const q = useDeferredValue(query.trim().toLowerCase());

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);

  const groups = useMemo(() => {
    const words = q.split(/\s+/).filter(Boolean);
    const filtered = items.filter(
      (i) =>
        (type === "all" || i.saleType === "both" || i.saleType === type) &&
        (!cat || i.category === cat) &&
        (!inStockOnly || i.status !== "out") &&
        words.every((w) => i.name.toLowerCase().includes(w) || i.category.toLowerCase().includes(w)),
    );
    const map = new Map<string, PublicItem[]>();
    for (const i of filtered) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    return [...map.entries()];
  }, [items, q, cat, inStockOnly, type]);

  if (items.length === 0) {
    return <p className="py-12 text-center text-muted">The product list will appear here soon.</p>;
  }

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 bg-paper/95 px-4 pb-3 pt-4 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-panel bg-surface p-1 ring-1 ring-line" role="radiogroup" aria-label="Show prices for">
          {(
            [
              ["all", "All"],
              ["retail", "Retail"],
              ["wholesale", "Wholesale"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={type === k}
              onClick={() => setType(k)}
              className={cn(
                "min-h-11 rounded-[0.75rem] font-display font-bold",
                type === k
                  ? k === "retail"
                    ? "bg-retail text-white"
                    : k === "wholesale"
                      ? "bg-whole text-white"
                      : "bg-ink text-white"
                  : k === "retail"
                    ? "text-retail-deep"
                    : k === "wholesale"
                      ? "text-whole-deep"
                      : "text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, e.g. garbage bag"
            aria-label="Search products"
            className={cn(inputClass, "pl-10 text-lg")}
          />
        </div>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip active={!cat} onClick={() => setCat(null)}>
            All
          </Chip>
          {categories.map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(cat === c ? null : c)}>
              {c}
            </Chip>
          ))}
        </div>
        <div className="mt-3 flex justify-end text-sm">
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="size-4 accent-retail"
            />
            Hide out of stock
          </label>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="py-12 text-center text-muted">
          {query ? `Nothing matches “${query}”. Try a shorter word.` : "No products here yet."}
        </p>
      ) : (
        groups.map(([category, list]) => (
          <section key={category} className="mt-6">
            <h2 className="mb-2 text-xl font-bold">{category}</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
              {list.map((i) => (
                <li key={i.id} className={cn("px-4 py-3.5", i.status === "out" && "bg-paper/60")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[1.0625rem] font-semibold leading-snug">{i.name}</p>
                      <p className="text-sm text-muted">per {i.unit}</p>
                    </div>
                    <StockBadge status={i.status} />
                  </div>
                  <dl className="num mt-2 flex gap-2">
                    {i.saleType !== "wholesale" && type !== "wholesale" && (
                      <div className="flex-1 rounded-field bg-retail-soft px-3 py-2">
                        <dt className="text-xs font-semibold text-retail-deep">
                          {i.saleType === "retail" ? "Retail only" : "Retail"}
                        </dt>
                        <dd className="font-display text-lg font-bold text-retail-deep">{formatMoney(i.retailPrice)}</dd>
                      </div>
                    )}
                    {i.saleType !== "retail" && type !== "retail" && (
                      <div className="flex-1 rounded-field bg-whole-soft px-3 py-2">
                        <dt className="text-xs font-semibold text-whole-deep">
                          {i.saleType === "wholesale" ? "Wholesale only" : "Wholesale"}
                          {i.saleType === "both" && i.wholesaleMinQty > 0 && `, ${formatQty(i.wholesaleMinQty)}+ ${i.unit}`}
                        </dt>
                        <dd className="font-display text-lg font-bold text-whole-deep">{formatMoney(i.wholesalePrice)}</dd>
                      </div>
                    )}
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold",
        active ? "border-ink bg-ink text-white" : "border-line-strong bg-surface text-ink hover:bg-surface/60",
      )}
    >
      {children}
    </button>
  );
}
