"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Minus, Plus, ScanBarcode, Search, Trash2, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatMoney, formatQty, lineTotal, parseMoney, parseQty, centsToInput } from "@/lib/money";
import { PRICE_LABEL, SALE_TYPE_LABEL, resolvePrice, qualifiesForWholesale, soldAs, type BillMode } from "@/lib/pricing";
import { inputClass } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { getCustomerPrices } from "../customers/actions";
import { linkBarcode } from "../products/actions";
import { cleanBarcode } from "@/lib/barcode";
import { beep, useBarcodeScanner, type Scan } from "@/lib/use-barcode-scanner";
import { CustomerPicker } from "./customer-picker";
import { Checkout } from "./checkout";
import type { BillCustomer, BillProduct, Line } from "./types";

const DRAFT_KEY = "sili-bill-draft";

type Draft = { mode: BillMode; customerId: string | null; lines: Line[] };

type Toast = { text: string; tone: "ok" | "bad" | "note"; key: number };

export function BillingScreen({
  products: initialProducts,
  customers: initialCustomers,
  initialCustomerId,
  initialScan,
  canLinkBarcodes,
}: {
  products: BillProduct[];
  customers: BillCustomer[];
  initialCustomerId?: string;
  /** A barcode scanned on another page, to add as soon as the screen opens */
  initialScan?: string;
  canLinkBarcodes: boolean;
}) {
  // Local copy so a barcode linked from this screen works straight away
  const [products, setProducts] = useState(initialProducts);
  const [mode, setMode] = useState<BillMode>("retail");
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [special, setSpecial] = useState<Record<string, number>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const restored = useRef(false);
  const searchInput = useRef<HTMLInputElement>(null);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const byBarcode = useMemo(
    () => new Map(products.filter((p) => p.barcode).map((p) => [p.barcode!, p])),
    [products],
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text: string, tone: Toast["tone"] = "ok") => setToast({ text, tone, key: Date.now() });
  const customer = customers.find((c) => c.id === customerId) ?? null;

  const pickCustomer = useCallback(async (c: BillCustomer | null) => {
    setCustomerId(c?.id ?? null);
    setSpecial({});
    if (c) {
      setMode(c.type);
      setSpecial(await getCustomerPrices(c.id));
    }
  }, []);

  // Restore an unfinished bill (e.g. the page was refreshed), or preselect a customer from the URL
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    let draft: Draft | null = null;
    try {
      draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null");
    } catch {}
    const wanted = initialCustomerId ?? draft?.customerId ?? null;
    const c = wanted ? initialCustomers.find((x) => x.id === wanted) : undefined;
    if (draft?.lines?.length) {
      setLines(draft.lines.filter((l) => byId.has(l.productId)));
      setMode(draft.mode);
    }
    if (c) {
      setCustomerId(c.id);
      if (!draft?.lines?.length) setMode(c.type);
      getCustomerPrices(c.id).then(setSpecial);
    }
    if (initialScan) {
      handleCode(initialScan);
      // Remove ?scan= so a refresh doesn't add it again
      window.history.replaceState(null, "", "/admin/billing");
    }
  }, [byId, initialCustomerId, initialCustomers, initialScan]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!restored.current) return;
    try {
      if (lines.length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ mode, customerId, lines } satisfies Draft));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
  }, [mode, customerId, lines]);

  const priced = useMemo(
    () =>
      lines.map((l) => {
        const p = byId.get(l.productId)!;
        const r = resolvePrice(p, l, mode, special[p.id]);
        return { line: l, product: p, ...r, total: lineTotal(l.qty, r.price) };
      }),
    [lines, byId, mode, special],
  );
  const subtotal = priced.reduce((s, x) => s + x.total, 0);

  // Only products sold the way this bill is (retail or wholesale) are offered
  const { results, hidden } = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matches = words.length
      ? products.filter((p) => words.every((w) => p.name.toLowerCase().includes(w) || p.category?.toLowerCase().includes(w)))
      : products;
    const inMode = matches.filter((p) => soldAs(p, mode));
    return { results: inMode.slice(0, 40), hidden: words.length ? matches.length - inMode.length : 0 };
  }, [products, query, mode]);

  const qtyIn = (id: string) => lines.find((l) => l.productId === id)?.qty ?? 0;

  function add(p: BillProduct) {
    setLines((ls) => {
      const i = ls.findIndex((l) => l.productId === p.id);
      if (i === -1)
        return [...ls, { productId: p.id, qty: 1, qtyText: "1", override: null, autoOff: false, saveSpecial: false }];
      const next = [...ls];
      const q = Math.round((next[i].qty + 1) * 1000) / 1000;
      next[i] = { ...next[i], qty: q, qtyText: formatQty(q) };
      return next;
    });
  }

  /** A barcode came in (scanner, or typed in the search box + Enter) */
  function handleCode(raw: string) {
    const code = cleanBarcode(raw);
    const p = code ? byBarcode.get(code) : undefined;
    if (!code || !p) {
      beep(false);
      setUnknownCode(code ?? raw);
      return;
    }
    add(p);
    beep();
    const inBill = Math.round(((lines.find((l) => l.productId === p.id)?.qty ?? 0) + 1) * 1000) / 1000;
    if (!soldAs(p, mode)) {
      say(`${p.name} added. It is ${SALE_TYPE_LABEL[p.saleType].toLowerCase()}, so it keeps that price.`, "note");
    } else {
      say(`${p.name} added${inBill > 1 ? ` (${formatQty(inBill)} in bill)` : ""}`);
    }
  }

  function onScan({ code, target, valueBefore }: Scan) {
    // The scanner typed into whatever box had focus: put that box back as it was
    if (target === searchInput.current) setQuery(valueBefore ?? "");
    const qtyFor = target instanceof HTMLInputElement ? target.dataset.qtyFor : undefined;
    if (qtyFor && valueBefore != null) {
      const q = parseQty(valueBefore);
      update(qtyFor, { qtyText: valueBefore, ...(q != null && q > 0 && { qty: q }) });
    }
    handleCode(code);
    return true;
  }

  // Scanning is paused while a pop-up window is open
  useBarcodeScanner(onScan, !pickerOpen && !checkoutOpen && !editing && !unknownCode);

  function update(id: string, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  }

  function step(id: string, d: number) {
    const l = lines.find((x) => x.productId === id);
    if (!l) return;
    const q = Math.round((l.qty + d) * 1000) / 1000;
    if (q <= 0) return remove(id);
    update(id, { qty: q, qtyText: formatQty(q) });
  }

  function remove(id: string) {
    setLines((ls) => ls.filter((l) => l.productId !== id));
  }

  function reset() {
    setLines([]);
    setCustomerId(null);
    setSpecial({});
    setMode("retail");
    setQuery("");
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
  }

  const editingLine = priced.find((x) => x.line.productId === editing);

  return (
    <div className={cn(mode === "retail" ? "mode-retail" : "mode-wholesale")}>
      {/* Mode switch: the one thing the cashier must never get wrong */}
      <div
        role="radiogroup"
        aria-label="Price type"
        className="grid grid-cols-2 gap-1 rounded-panel bg-(--m-soft) p-1 transition-colors"
      >
        {(["retail", "wholesale"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "min-h-14 rounded-[0.75rem] font-display text-lg font-bold transition-colors",
              mode === m ? "bg-(--m) text-white shadow-sm" : "text-(--m-deep) hover:bg-white/60",
            )}
          >
            {m === "retail" ? "Retail" : "Wholesale"}
          </button>
        ))}
      </div>

      {/* Customer */}
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="mt-3 flex w-full items-center gap-3 rounded-panel border border-line bg-surface px-4 py-3 text-left hover:border-line-strong"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-(--m-soft) text-(--m-deep)">
          <User className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{customer ? customer.name : "Walk-in customer"}</span>
          <span className="block text-sm text-muted">
            {customer
              ? customer.balance > 0
                ? `Owes ${formatMoney(customer.balance)}`
                : Object.keys(special).length
                  ? `${Object.keys(special).length} special ${Object.keys(special).length === 1 ? "price" : "prices"}`
                  : customer.phone || "No credit due"
              : "Tap to choose a customer for credit or special prices"}
          </span>
        </span>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </button>

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        {/* Products */}
        <section aria-label="Products">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              ref={searchInput}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                const code = cleanBarcode(query);
                if (code && byBarcode.has(code)) {
                  handleCode(code);
                  setQuery("");
                } else if (results.length === 1) {
                  add(results.at(0)!);
                  setQuery("");
                } else if (code && /^\d{6,}$/.test(code)) {
                  handleCode(code); // looks like a barcode nobody has yet
                  setQuery("");
                }
              }}
              placeholder="Search or scan a product"
              aria-label="Search product to add"
              className={cn(inputClass, "min-h-12 pl-10 text-lg focus:border-(--m) focus:ring-(--m)/25")}
            />
          </div>
          {products.length === 0 ? (
            <p className="mt-4 text-muted">No products yet. Add products first.</p>
          ) : (
            <ul className="mt-2 max-h-[22rem] divide-y divide-line overflow-y-auto rounded-panel border border-line bg-surface lg:max-h-[calc(100dvh-16rem)]">
              {results.map((p) => {
                const inBill = qtyIn(p.id);
                const sp = special[p.id];
                const price = sp ?? resolvePrice(p, { qty: 1 }, mode).price;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => add(p)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-paper active:bg-(--m-soft)"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold leading-snug">{p.name}</span>
                        <span className={cn("num block text-sm", p.stock <= 0 ? "text-bad" : "text-muted")}>
                          {p.stock <= 0 ? "Out of stock" : `${formatQty(p.stock)} ${p.unit} left`}
                          {p.saleType !== "both" && <span className="text-(--m-deep)">, {SALE_TYPE_LABEL[p.saleType].toLowerCase()}</span>}
                        </span>
                      </span>
                      <span className="num shrink-0 text-right">
                        <span className="block font-semibold text-(--m-deep)">{formatMoney(price)}</span>
                        {sp != null && <span className="block text-xs font-semibold text-warn">Special</span>}
                      </span>
                      <span
                        className={cn(
                          "num grid size-9 shrink-0 place-items-center rounded-full font-bold",
                          inBill ? "bg-(--m) text-white" : "bg-(--m-soft) text-(--m-deep)",
                        )}
                        aria-label={inBill ? `${formatQty(inBill)} in bill, add one more` : "Add"}
                      >
                        {inBill ? formatQty(inBill) : <Plus className="size-5" aria-hidden />}
                      </span>
                    </button>
                  </li>
                );
              })}
              {results.length === 0 && hidden === 0 && (
                <li className="px-3 py-6 text-center text-muted">
                  {query ? `No product matches “${query}”.` : `No products are sold ${mode} yet.`}
                </li>
              )}
              {hidden > 0 && (
                <li className="px-3 py-3 text-center text-sm text-muted">
                  {hidden} more {hidden === 1 ? "match is" : "matches are"} sold {mode === "retail" ? "wholesale" : "retail"} only.{" "}
                  <button
                    type="button"
                    onClick={() => setMode(mode === "retail" ? "wholesale" : "retail")}
                    className="font-semibold text-(--m-deep) underline"
                  >
                    Switch to {mode === "retail" ? "Wholesale" : "Retail"}
                  </button>
                </li>
              )}
            </ul>
          )}
        </section>

        {/* The bill */}
        <section aria-label="Bill" className="lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">
              Bill <span className="font-sans text-base font-normal text-muted">({lines.length} {lines.length === 1 ? "item" : "items"})</span>
            </h2>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={() => confirm("Clear this bill?") && reset()}
                className="text-sm font-semibold text-muted hover:text-bad"
              >
                Clear
              </button>
            )}
          </div>

          {lines.length === 0 ? (
            <p className="mt-2 rounded-panel border border-dashed border-line-strong px-4 py-8 text-center text-muted">
              Tap a product to add it.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-line rounded-panel border border-line bg-surface">
              {priced.map(({ line, product: p, price, type, auto, total }) => {
                const over = line.qty > p.stock;
                const canAuto = mode === "retail" && line.override == null && special[p.id] == null && qualifiesForWholesale(p, line.qty);
                return (
                  <li key={p.id} className="px-3 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold leading-snug">{p.name}</p>
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        className="-mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-bad-soft hover:text-bad"
                        aria-label={`Remove ${p.name}`}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="flex items-center rounded-field border border-line-strong">
                        <button
                          type="button"
                          onClick={() => step(p.id, -1)}
                          className="grid size-10 place-items-center"
                          aria-label="One less"
                        >
                          <Minus className="size-4" aria-hidden />
                        </button>
                        <input
                          value={line.qtyText}
                          inputMode="decimal"
                          aria-label={`Quantity of ${p.name}`}
                          data-qty-for={p.id}
                          onChange={(e) => {
                            const t = e.target.value;
                            const q = parseQty(t);
                            update(p.id, { qtyText: t, ...(q != null && q > 0 && { qty: q }) });
                          }}
                          onBlur={() => update(p.id, { qtyText: formatQty(line.qty) })}
                          className="num h-10 w-14 border-x border-line-strong text-center font-semibold focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => step(p.id, 1)}
                          className="grid size-10 place-items-center"
                          aria-label="One more"
                        >
                          <Plus className="size-4" aria-hidden />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditing(p.id)}
                        className="num min-w-0 flex-1 rounded-field px-2 py-1 text-left hover:bg-paper"
                        aria-label={`Change price of ${p.name}`}
                      >
                        <span className="block text-sm text-muted">
                          × {formatMoney(price)} <span className="text-xs">/{p.unit}</span>
                        </span>
                        <span
                          className={cn(
                            "inline-block rounded px-1.5 text-xs font-semibold",
                            type === "retail" && "bg-retail-soft text-retail-deep",
                            type === "wholesale" && "bg-whole-soft text-whole-deep",
                            (type === "special" || type === "custom") && "bg-warn-soft text-warn",
                          )}
                        >
                          {PRICE_LABEL[type]}
                          {auto && ` (${formatQty(p.wholesaleMinQty)}+)`}
                        </span>
                      </button>
                      <span className="num shrink-0 text-right font-display text-lg font-bold">{formatMoney(total)}</span>
                    </div>
                    {!soldAs(p, mode) && (
                      <p className="mt-1.5 text-sm font-semibold text-(--m-deep)">
                        {SALE_TYPE_LABEL[p.saleType]}, so it stays at the {p.saleType} price
                      </p>
                    )}
                    {over && (
                      <p className="mt-1.5 text-sm font-semibold text-warn">
                        Only {formatQty(Math.max(p.stock, 0))} {p.unit} in stock
                      </p>
                    )}
                    {line.autoOff && mode === "retail" && qualifiesForWholesale(p, line.qty) && line.override == null && (
                      <button
                        type="button"
                        onClick={() => update(p.id, { autoOff: false })}
                        className="mt-1 text-sm font-semibold text-whole hover:underline"
                      >
                        Use wholesale price ({formatMoney(p.wholesalePrice)})
                      </button>
                    )}
                    {canAuto && auto && (
                      <button
                        type="button"
                        onClick={() => update(p.id, { autoOff: true })}
                        className="mt-1 text-sm font-semibold text-muted hover:underline"
                      >
                        Charge retail price instead
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {/* Total bar: fixed above the tab bar on phones, part of the column on desktop */}
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface px-4 py-3 lg:static lg:mt-4 lg:rounded-panel lg:border">
            <div className="mx-auto flex max-w-5xl items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">Total</p>
                <p className="num font-display text-2xl font-extrabold leading-none text-(--m-deep)">{formatMoney(subtotal)}</p>
              </div>
              <button
                type="button"
                disabled={lines.length === 0}
                onClick={() => setCheckoutOpen(true)}
                className="min-h-12 rounded-field bg-(--m) px-6 font-bold text-white transition-colors hover:bg-(--m-deep) disabled:opacity-40"
              >
                Checkout
              </button>
            </div>
          </div>
          {/* Room so the fixed bar never covers the last line on phones */}
          <div className="h-20 lg:hidden" aria-hidden />
        </section>
      </div>

      {toast && (
        <div
          key={toast.key}
          role="status"
          className={cn(
            "sheet-enter fixed inset-x-4 bottom-[calc(9.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-panel px-4 py-3 font-semibold shadow-lg lg:bottom-8",
            toast.tone === "ok" && "bg-ok text-white",
            toast.tone === "note" && "bg-(--m-deep) text-white",
            toast.tone === "bad" && "bg-bad text-white",
          )}
        >
          <ScanBarcode className="size-5 shrink-0" aria-hidden />
          {toast.text}
        </div>
      )}

      {unknownCode && (
        <UnknownBarcode
          code={unknownCode}
          mode={mode}
          products={products}
          canLink={canLinkBarcodes}
          onClose={() => setUnknownCode(null)}
          onLinked={(p, code) => {
            const linked = { ...p, barcode: code };
            setProducts((ps) => ps.map((x) => (x.id === p.id ? linked : x.barcode === code ? { ...x, barcode: null } : x)));
            add(linked);
            setUnknownCode(null);
            beep();
            say(`Barcode saved on ${p.name}. Added to the bill.`);
          }}
        />
      )}

      <CustomerPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        customers={customers}
        onPick={pickCustomer}
        onAdded={(c) => {
          setCustomers((cs) => [...cs, c].sort((a, b) => a.name.localeCompare(b.name)));
          pickCustomer(c);
        }}
      />

      {editingLine && (
        <PriceEditor
          key={editingLine.line.productId}
          product={editingLine.product}
          line={editingLine.line}
          current={editingLine.price}
          mode={mode}
          special={special[editingLine.product.id]}
          customer={customer}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            update(editingLine.line.productId, patch);
            setEditing(null);
          }}
        />
      )}

      <Checkout
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        mode={mode}
        customer={customer}
        lines={priced.map(({ line, product, price, type, total }) => ({ line, product, price, type, total }))}
        subtotal={subtotal}
        onDone={(balanceChange) => {
          if (customer && balanceChange) {
            setCustomers((cs) => cs.map((c) => (c.id === customer.id ? { ...c, balance: c.balance + balanceChange } : c)));
          }
          // The bill is saved: clear it now, so leaving with "Open bill" can't bring its items back
          setLines([]);
          try {
            sessionStorage.removeItem(DRAFT_KEY);
          } catch {}
        }}
        onNewBill={() => {
          setCheckoutOpen(false);
          reset();
        }}
      />
    </div>
  );
}

function PriceEditor({
  product,
  line,
  current,
  mode,
  special,
  customer,
  onClose,
  onSave,
}: {
  product: BillProduct;
  line: Line;
  current: number;
  mode: BillMode;
  special?: number;
  customer: BillCustomer | null;
  onClose: () => void;
  onSave: (patch: Partial<Line>) => void;
}) {
  const [text, setText] = useState(centsToInput(current));
  const [save, setSave] = useState(line.saveSpecial);
  const cents = parseMoney(text);
  const valid = cents != null && cents >= 0;
  const standard = resolvePrice(product, { ...line, override: null }, mode, special).price;

  return (
    <Sheet
      open
      onClose={onClose}
      className={mode === "retail" ? "mode-retail" : "mode-wholesale"}
      title="Change price"
      footer={
        <div className="flex gap-2">
          {line.override != null && (
            <button
              type="button"
              onClick={() => onSave({ override: null, saveSpecial: false })}
              className="min-h-12 flex-1 rounded-field border border-line-strong font-semibold"
            >
              Reset to {formatMoney(standard)}
            </button>
          )}
          <button
            type="button"
            disabled={!valid}
            onClick={() => valid && onSave({ override: cents === standard && !save ? null : cents, saveSpecial: save })}
            className="min-h-12 flex-1 rounded-field bg-(--m) font-bold text-white disabled:opacity-40"
          >
            Use this price
          </button>
        </div>
      }
    >
      <div className={cn(mode === "retail" ? "mode-retail" : "mode-wholesale")}>
        <p className="font-semibold">{product.name}</p>
        <dl className="num mt-2 grid grid-cols-2 gap-2 text-sm">
          {product.saleType !== "wholesale" && (
            <div className="rounded-field bg-retail-soft px-3 py-2 text-retail-deep">
              <dt>Retail</dt>
              <dd className="font-bold">{formatMoney(product.retailPrice)}</dd>
            </div>
          )}
          {product.saleType !== "retail" && (
            <div className="rounded-field bg-whole-soft px-3 py-2 text-whole-deep">
              <dt>Wholesale</dt>
              <dd className="font-bold">{formatMoney(product.wholesalePrice)}</dd>
            </div>
          )}
          {special != null && (
            <div className="col-span-2 rounded-field bg-warn-soft px-3 py-2 text-warn">
              <dt>{customer?.name}&apos;s special price</dt>
              <dd className="font-bold">{formatMoney(special)}</dd>
            </div>
          )}
        </dl>
        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-semibold">Price per {product.unit} on this bill (Rs)</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            inputMode="decimal"
            autoFocus
            onFocus={(e) => e.target.select()}
            className={cn(inputClass, "num min-h-14 font-display text-2xl font-bold")}
          />
        </label>
        {customer && (
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="mt-1 size-5 accent-retail" />
            <span>
              <span className="block font-semibold">Always give {customer.name} this price</span>
              <span className="block text-sm text-muted">Saved when the bill is saved. Change it later on their page.</span>
            </span>
          </label>
        )}
      </div>
    </Sheet>
  );
}

function UnknownBarcode({
  code,
  mode,
  products,
  canLink,
  onClose,
  onLinked,
}: {
  code: string;
  mode: BillMode;
  products: BillProduct[];
  canLink: boolean;
  onClose: () => void;
  onLinked: (p: BillProduct, code: string) => void;
}) {
  const [linking, setLinking] = useState(false);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<string | null>(null);

  // Products without a barcode first: those are the ones still to be linked
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter((p) => words.every((w) => p.name.toLowerCase().includes(w)))
      .sort((a, b) => Number(!!a.barcode) - Number(!!b.barcode) || a.name.localeCompare(b.name))
      .slice(0, 50);
  }, [products, q]);

  async function link(p: BillProduct) {
    if (p.barcode && !confirm(`${p.name} already has barcode ${p.barcode}. Replace it with ${code}?`)) return;
    setPending(p.id);
    setError(undefined);
    const r = await linkBarcode(p.id, code);
    setPending(null);
    if (r.error || !r.barcode) return setError(r.error ?? "Couldn't save the barcode. Try again.");
    onLinked(p, r.barcode);
  }

  return (
    <Sheet open onClose={onClose} className={mode === "retail" ? "mode-retail" : "mode-wholesale"} title={linking ? "Which product is this?" : "Barcode not found"}>
      {!linking ? (
        <div className="space-y-4">
          <p>
            No product has barcode <span className="num rounded bg-paper px-1.5 py-0.5 font-semibold">{code}</span> yet.
          </p>
          {canLink ? (
            <div className="grid gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setLinking(true)}
                className="min-h-12 rounded-field bg-(--m) px-4 font-bold text-white hover:bg-(--m-deep)"
              >
                Link to a product
              </button>
              <Link
                href={`/admin/products/new?barcode=${encodeURIComponent(code)}&after=billing`}
                className="grid min-h-12 place-items-center rounded-field border border-line-strong font-semibold hover:bg-paper"
              >
                Add as new product
              </Link>
              <p className="text-sm text-muted">
                Link it when the product is already in the list without its barcode. The bill you are making is kept.
              </p>
            </div>
          ) : (
            <p className="text-muted">Ask the owner to add this barcode to the product.</p>
          )}
          <button type="button" onClick={onClose} className="text-sm font-semibold text-muted hover:underline">
            Cancel
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Pick the product with barcode <span className="num font-semibold text-ink">{code}</span>. Next time, scanning it adds the
            product straight away.
          </p>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
              placeholder="Search products"
              aria-label="Search products"
              className={cn(inputClass, "pl-10")}
            />
          </div>
          {error && <p className="rounded-field bg-bad-soft px-3 py-2 text-sm font-semibold text-bad">{error}</p>}
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={pending !== null}
                  onClick={() => link(p)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-paper disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="num block text-sm text-muted">{p.barcode ? `Has barcode ${p.barcode}` : "No barcode yet"}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-(--m-deep)">{pending === p.id ? "Saving…" : "Link"}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="py-6 text-center text-muted">No product matches.</li>}
          </ul>
          <button type="button" onClick={() => setLinking(false)} className="text-sm font-semibold text-muted hover:underline">
            ‹ Back
          </button>
        </div>
      )}
    </Sheet>
  );
}
