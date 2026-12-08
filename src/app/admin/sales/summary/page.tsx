import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/db";
import { daySummary } from "@/lib/queries";
import { Empty, PageHeader, Panel, inputClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { formatMoney, formatQty, plural } from "@/lib/money";
import { DAY, dayStart, formatDate, fromDateKey, requestTime, toDateKey } from "@/lib/time";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Day summary" };

export default async function DaySummaryPage({ searchParams }: PageProps<"/admin/sales/summary">) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = dayStart(requestTime());
  const start = (typeof sp.date === "string" && fromDateKey(sp.date)) || today;
  const key = toDateKey(start);
  const s = await daySummary(getDb(), start);
  const t = s.totals;
  const isOwner = user.role === "owner";
  const isToday = start === today;

  return (
    <>
      <PageHeader
        title="Day summary"
        subtitle={isToday ? `Today, ${formatDate(start)}` : formatDate(start)}
        back={{ href: `/admin/sales?date=${key}`, label: "Bills" }}
        actions={
          <>
            <PrintButton href={`/receipt/day/${key}`}>Print summary</PrintButton>
            <WhatsAppButton date={key} />
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Link href={`/admin/sales/summary?date=${toDateKey(start - DAY)}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
          ‹ Previous day
        </Link>
        {!isToday && (
          <Link href={`/admin/sales/summary?date=${toDateKey(start + DAY)}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
            Next day ›
          </Link>
        )}
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={key} max={toDateKey(today)} className={cn(inputClass, "w-auto")} aria-label="Pick a date" />
          <button className="rounded-field bg-ink px-3 font-semibold text-white">Go</button>
        </form>
      </div>

      <div className="num grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Sales" value={formatMoney(t.total)} sub={plural(t.bills, "bill")} strong />
        <Card label="Retail" value={formatMoney(t.retail)} sub={plural(t.retailBills, "bill")} dot="bg-retail" />
        <Card label="Wholesale" value={formatMoney(t.wholesale)} sub={plural(t.wholesaleBills, "bill")} dot="bg-whole" />
        <Card label="Cash in" value={formatMoney(s.cashIn)} sub={s.paidBack > 0 ? `incl. ${formatMoney(s.paidBack)} credit paid back` : "From bills"} />
        <Card label="Given on credit" value={formatMoney(t.credit)} />
        <Card label="Discounts" value={formatMoney(t.discount)} />
        {isOwner && <Card label="Profit" value={formatMoney(t.profit)} tone={t.profit < 0 ? "text-bad" : "text-ok"} />}
        {s.cancelled > 0 && <Card label="Cancelled bills" value={String(s.cancelled)} sub="Not counted" />}
      </div>

      <h2 className="mb-3 mt-8 text-xl font-semibold">
        Products sold <span className="font-sans text-base font-normal text-muted">({s.products.length})</span>
      </h2>
      {s.products.length === 0 ? (
        <Empty title="No sales on this day" />
      ) : (
        <Panel className="num p-0 sm:p-0">
          <ul className="divide-y divide-line">
            {s.products.map((p) => (
              <li key={p.name + p.unit} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted">
                    Sold <span className="font-semibold text-ink">{formatQty(p.qty)} {p.unit}</span>
                    {p.retailQty > 0 && p.wholesaleQty > 0 && ` (${formatQty(p.retailQty)} retail, ${formatQty(p.wholesaleQty)} wholesale)`}
                    {p.retailQty > 0 && p.wholesaleQty === 0 && " retail"}
                    {p.wholesaleQty > 0 && p.retailQty === 0 && " wholesale"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-lg font-bold">{formatMoney(p.amount)}</p>
                  {isOwner && <p className="text-xs text-muted">profit {formatMoney(p.profit)}</p>}
                </div>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-line-strong px-4 py-3">
            <div className="flex justify-between">
              <dt className="text-muted">All products</dt>
              <dd>{formatMoney(t.total + t.discount)}</dd>
            </div>
            {t.discount > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">Discounts</dt>
                <dd>- {formatMoney(t.discount)}</dd>
              </div>
            )}
            <div className="flex items-end justify-between">
              <dt className="font-semibold">Total sales</dt>
              <dd className="font-display text-2xl font-extrabold">{formatMoney(t.total)}</dd>
            </div>
          </dl>
        </Panel>
      )}
      <p className="mt-2 text-sm text-muted">Cancelled bills are not counted. Prices are what each bill charged.</p>
    </>
  );
}

function Card({ label, value, sub, dot, tone, strong }: { label: string; value: string; sub?: string; dot?: string; tone?: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-panel border bg-surface p-3.5", strong ? "border-ink" : "border-line")}>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        {dot && <span className={cn("size-2.5 rounded-sm", dot)} aria-hidden />}
        {label}
      </p>
      <p className={cn("font-display text-xl font-bold", tone)}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}
