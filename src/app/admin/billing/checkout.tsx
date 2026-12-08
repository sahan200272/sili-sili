"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { Notice, inputClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatMoney, formatQty, parseMoney } from "@/lib/money";
import { PRICE_LABEL, type BillMode, type PriceType } from "@/lib/pricing";
import { createSale } from "./actions";
import { PrintButton } from "@/components/print-button";
import { WhatsAppButton } from "@/components/whatsapp-button";
import type { BillCustomer, BillProduct, Line, PayMethod } from "./types";

type PricedLine = { line: Line; product: BillProduct; price: number; type: PriceType; total: number };

type Saved = {
  billNo?: number;
  saleId: string;
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  total: number;
  cashPaid: number;
  credit: number;
  received: number;
  customer: BillCustomer | null;
  mode: BillMode;
};

export function Checkout({
  open,
  onClose,
  mode,
  customer,
  lines,
  subtotal,
  onDone,
  onNewBill,
}: {
  open: boolean;
  onClose: () => void;
  mode: BillMode;
  customer: BillCustomer | null;
  lines: PricedLine[];
  subtotal: number;
  onDone: (balanceChange: number) => void;
  onNewBill: () => void;
}) {
  const [discountText, setDiscountText] = useState("");
  const [chosenMethod, setMethod] = useState<PayMethod>("cash");
  const [receivedText, setReceivedText] = useState("");
  const [paidNowText, setPaidNowText] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [pending, start] = useTransition();

  // A walk-in customer can only pay cash
  const method: PayMethod = customer ? chosenMethod : "cash";

  const discount = Math.max(parseMoney(discountText) ?? 0, 0);
  const total = Math.max(subtotal - discount, 0);
  const received = parseMoney(receivedText) ?? 0;
  const paidNow =
    method === "cash" ? total : method === "credit" ? 0 : Math.min(Math.max(parseMoney(paidNowText) ?? 0, 0), total);
  const credit = total - paidNow;
  const change = method === "cash" && received > total ? received - total : 0;
  const short = method === "cash" && receivedText !== "" && received < total;
  const discountError = discountText !== "" && (parseMoney(discountText) == null || discount > subtotal);

  function close() {
    setError(undefined);
    onClose();
  }

  function save() {
    setError(undefined);
    if (discountError) return setError("Discount must be a number no bigger than the bill.");
    if (method === "part" && (paidNow <= 0 || paidNow >= total))
      return setError("For part payment, enter an amount between zero and the total.");
    start(async () => {
      const r = await createSale({
        mode,
        customerId: customer?.id ?? null,
        lines: lines.map(({ line }) => ({
          productId: line.productId,
          qty: line.qty,
          override: line.override,
          autoOff: line.autoOff,
          saveSpecial: line.saveSpecial,
        })),
        discount,
        cashPaid: paidNow,
        cashReceived: method === "cash" ? received : paidNow,
        note,
      });
      if (r.error || !r.saleId) return setError(r.error ?? "The bill could not be saved. Try again.");
      setSaved({
        billNo: r.billNo,
        saleId: r.saleId,
        lines,
        subtotal,
        discount,
        total,
        cashPaid: paidNow,
        credit,
        received: method === "cash" ? received : paidNow,
        customer,
        mode,
      });
      onDone(credit);
    });
  }

  function newBill() {
    setSaved(null);
    setDiscountText("");
    setReceivedText("");
    setPaidNowText("");
    setNote("");
    setMethod("cash");
    onNewBill();
  }

  if (saved) {
    return (
      <Sheet
        open={open}
        onClose={newBill}
        className={mode === "retail" ? "mode-retail" : "mode-wholesale"}
        title={saved.billNo ? `Bill #${saved.billNo}` : "Bill saved"}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <PrintButton href={`/receipt/${saved.saleId}`} className="min-h-12 px-2" />
            <WhatsAppButton saleId={saved.saleId} className="min-h-12 px-2" />
            <Link
              href={`/admin/sales/${saved.saleId}`}
              className="grid min-h-12 place-items-center rounded-field border border-line-strong px-2 font-semibold"
            >
              Open bill
            </Link>
            <button type="button" onClick={newBill} autoFocus className="min-h-12 rounded-field bg-(--m) font-bold text-white">
              New bill
            </button>
          </div>
        }
      >
        <div className="flex items-center gap-3 rounded-panel bg-ok-soft px-4 py-3 text-ok">
          <CircleCheck className="size-7 shrink-0" aria-hidden />
          <p className="font-semibold">Saved. Stock has been updated.</p>
        </div>
        {saved.cashPaid > 0 && saved.received > saved.total && (
          <div className="mt-4 rounded-panel border-2 border-(--m) px-4 py-3 text-center">
            <p className="text-muted">Give change</p>
            <p className="num font-display text-4xl font-extrabold text-(--m-deep)">{formatMoney(saved.received - saved.total)}</p>
          </div>
        )}
        <BillSummary {...saved} />
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      className={mode === "retail" ? "mode-retail" : "mode-wholesale"}
      title="Checkout"
      footer={
        <button
          type="button"
          onClick={save}
          disabled={pending || lines.length === 0}
          className="min-h-14 w-full rounded-field bg-(--m) font-display text-lg font-bold text-white transition-colors hover:bg-(--m-deep) disabled:opacity-50"
        >
          {pending ? "Saving…" : `Save bill  ${formatMoney(total)}`}
        </button>
      }
    >
      <div className="space-y-5">
        <dl className="num space-y-1">
          <Row label={`Items (${lines.length})`} value={formatMoney(subtotal)} />
          <div className="flex items-center justify-between gap-3">
            <dt>
              <label htmlFor="discount">Discount (Rs)</label>
            </dt>
            <dd>
              <input
                id="discount"
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                inputMode="decimal"
                placeholder="0"
                className={cn(inputClass, "num w-32 text-right", discountError && "border-bad")}
              />
            </dd>
          </div>
          <div className="flex items-end justify-between border-t border-line pt-2">
            <dt className="font-semibold">Total</dt>
            <dd className="font-display text-3xl font-extrabold text-(--m-deep)">{formatMoney(total)}</dd>
          </div>
        </dl>

        <fieldset>
          <legend className="mb-2 font-semibold">Payment</legend>
          <div className="grid grid-cols-3 gap-1 rounded-field bg-paper p-1" role="radiogroup">
            {(
              [
                ["cash", "Cash"],
                ["credit", "Credit"],
                ["part", "Part paid"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                disabled={m !== "cash" && !customer}
                onClick={() => setMethod(m)}
                className={cn(
                  "min-h-11 rounded-[0.5rem] font-semibold disabled:opacity-40",
                  method === m ? "bg-surface shadow-sm ring-1 ring-line-strong" : "text-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {!customer && <p className="mt-1.5 text-sm text-muted">To give credit, close this and choose a customer.</p>}
        </fieldset>

        {method === "cash" && (
          <div>
            <label htmlFor="received" className="mb-1 block font-semibold">
              Cash received
            </label>
            <input
              id="received"
              value={receivedText}
              onChange={(e) => setReceivedText(e.target.value)}
              inputMode="decimal"
              placeholder={formatMoney(total, false)}
              className={cn(inputClass, "num min-h-12 text-xl font-semibold")}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {quickCash(total).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setReceivedText(String(v / 100))}
                  className="num rounded-full border border-line-strong px-3 py-1.5 text-sm font-semibold hover:bg-paper"
                >
                  {v === total ? "Exact" : formatMoney(v)}
                </button>
              ))}
            </div>
            {change > 0 && (
              <p className="num mt-3 rounded-field bg-(--m-soft) px-3 py-2 text-lg font-bold text-(--m-deep)">
                Change: {formatMoney(change)}
              </p>
            )}
            {short && <p className="mt-2 text-sm font-semibold text-bad">That is {formatMoney(total - received)} short.</p>}
          </div>
        )}

        {method === "part" && (
          <div>
            <label htmlFor="paidnow" className="mb-1 block font-semibold">
              Paid now
            </label>
            <input
              id="paidnow"
              value={paidNowText}
              onChange={(e) => setPaidNowText(e.target.value)}
              inputMode="decimal"
              className={cn(inputClass, "num min-h-12 text-xl font-semibold")}
            />
          </div>
        )}

        {customer && method !== "cash" && (
          <p className="num rounded-field bg-warn-soft px-3 py-2 text-warn">
            <span className="font-bold">{formatMoney(credit)}</span> goes on {customer.name}&apos;s credit. New balance:{" "}
            <span className="font-bold">{formatMoney(customer.balance + credit)}</span>
          </p>
        )}

        <div>
          <label htmlFor="note" className="mb-1 block text-sm font-semibold">
            Note
          </label>
          <input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional"
            className={inputClass}
          />
        </div>

        {error && <Notice>{error}</Notice>}
      </div>
    </Sheet>
  );
}

function quickCash(total: number): number[] {
  const notes = [10000, 50000, 100000, 500000]; // Rs 100, 500, 1000, 5000 in cents
  const out = [total];
  for (const n of notes) {
    const v = Math.ceil(total / n) * n;
    if (v > total && !out.includes(v)) out.push(v);
    if (out.length >= 4) break;
  }
  return out;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "font-bold")}>
      <dt className={strong ? undefined : "text-muted"}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function BillSummary(s: Omit<Saved, "saleId" | "billNo">) {
  return (
    <div className="num mt-4">
      <p className="text-sm text-muted">
        {s.mode === "retail" ? "Retail" : "Wholesale"} bill{s.customer ? ` for ${s.customer.name}` : ""}
      </p>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {s.lines.map(({ product, line, price, type, total }) => (
          <li key={product.id} className="flex justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block">{product.name}</span>
              <span className="block text-sm text-muted">
                {formatQty(line.qty)} × {formatMoney(price)}
                {type !== "retail" && type !== s.mode ? ` (${PRICE_LABEL[type]})` : ""}
              </span>
            </span>
            <span className="shrink-0 font-semibold">{formatMoney(total)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-1">
        {s.discount > 0 && (
          <>
            <Row label="Items" value={formatMoney(s.subtotal)} />
            <Row label="Discount" value={`- ${formatMoney(s.discount)}`} />
          </>
        )}
        <Row label="Total" value={formatMoney(s.total)} strong />
        {s.credit > 0 && (
          <>
            <Row label="Paid now" value={formatMoney(s.cashPaid)} />
            <Row label="On credit" value={formatMoney(s.credit)} strong />
          </>
        )}
        {s.credit === 0 && s.received > s.total && (
          <>
            <Row label="Cash received" value={formatMoney(s.received)} />
            <Row label="Change" value={formatMoney(s.received - s.total)} />
          </>
        )}
      </dl>
    </div>
  );
}
