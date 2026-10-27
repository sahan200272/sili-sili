import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { daySummary } from "@/lib/queries";
import { SHOP } from "@/config/shop";
import { formatMoney, formatQty } from "@/lib/money";
import { formatDate, formatDateTime, fromDateKey, requestTime } from "@/lib/time";
import { ReceiptPrinter } from "../../[id]/receipt-printer";
import { Row, Rule } from "../../parts";

export const metadata: Metadata = { title: "Day summary" };
export const dynamic = "force-dynamic";

/** One day's sales by product, laid out for the 58 mm receipt printer */
export default async function DaySummaryReceipt({ params, searchParams }: PageProps<"/receipt/day/[date]">) {
  const user = await requireUser();
  const { date } = await params;
  const sp = await searchParams;
  const start = fromDateKey(date);
  if (start == null) notFound();
  const s = await daySummary(getDb(), start);
  const t = s.totals;

  return (
    <div className="min-h-dvh bg-paper py-6 text-black print:bg-white print:py-0">
      <ReceiptPrinter autoPrint={sp.print === "1"} />
      <article
        id="receipt"
        className="num mx-auto w-[48mm] bg-white text-[11.5px] leading-[1.35] text-black shadow-sm print:shadow-none"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <header className="pb-1 text-center">
          <p className="text-[15px] font-bold leading-tight">{SHOP.name}</p>
          <p className="mt-0.5 font-bold">DAY SUMMARY</p>
          <p className="font-bold">{formatDate(start)}</p>
        </header>
        <Rule />
        <Row label="Bills" value={String(t.bills)} />
        <Row label="Retail bills" value={String(t.retailBills)} />
        <Row label="Wholesale bills" value={String(t.wholesaleBills)} />
        <Rule />

        {s.products.length === 0 ? (
          <p className="py-1 text-center">No sales on this day.</p>
        ) : (
          <ul>
            {s.products.map((p) => (
              <li key={p.name + p.unit} className="py-0.5">
                <p className="font-bold leading-tight">{p.name}</p>
                <div className="flex justify-between gap-1">
                  <span>
                    {formatQty(p.qty)} {p.unit}
                  </span>
                  <span>{formatMoney(p.amount, false)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Rule />

        <Row label="Items" value={formatMoney(t.total + t.discount)} />
        {t.discount > 0 && <Row label="Discounts" value={`- ${formatMoney(t.discount)}`} />}
        <div className="my-0.5 flex items-baseline justify-between text-[15px] font-bold">
          <span>SALES</span>
          <span>{formatMoney(t.total)}</span>
        </div>
        <Row label="Retail" value={formatMoney(t.retail)} />
        <Row label="Wholesale" value={formatMoney(t.wholesale)} />
        <Rule />
        <Row label="Cash from bills" value={formatMoney(t.cashPaid)} />
        <Row label="Credit paid back" value={formatMoney(s.paidBack)} />
        <Row label="CASH IN" value={formatMoney(s.cashIn)} bold />
        <Row label="Given on credit" value={formatMoney(t.credit)} />
        {user.role === "owner" && <Row label="Profit" value={formatMoney(t.profit)} />}
        {s.cancelled > 0 && <p className="mt-1">Cancelled bills: {s.cancelled} (not counted)</p>}
        <Rule />
        <p className="text-center">Printed {formatDateTime(requestTime())}</p>
        <div className="h-[6mm]" />
      </article>

      <p className="no-print mt-4 text-center text-sm text-muted">
        This is how the summary prints on 58 mm paper.{" "}
        <button type="button" data-print className="font-semibold text-retail underline">
          Print
        </button>
      </p>
    </div>
  );
}
