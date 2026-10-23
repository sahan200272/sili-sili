import Link from "next/link";
import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { getDb } from "@/db";
import { bestSellers, dailyTotals, paymentsReceived, salesSummary } from "@/lib/queries";
import { Empty, PageHeader, Panel } from "@/components/ui";
import { formatMoney, formatQty, plural } from "@/lib/money";
import { DAY, formatDate, formatMonth, fromMonthKey, monthStart, nextMonthStart, requestTime, toDateKey, toMonthKey } from "@/lib/time";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireOwner();
  const sp = await searchParams;
  const now = requestTime();
  const thisMonth = monthStart(now);
  const from = (typeof sp.month === "string" && fromMonthKey(sp.month)) || thisMonth;
  const to = nextMonthStart(from);
  const db = getDb();
  const [sum, paid, days, best] = await Promise.all([
    salesSummary(db, from, to),
    paymentsReceived(db, from, to),
    dailyTotals(db, from, to),
    bestSellers(db, from, to, 10),
  ]);
  const maxDay = Math.max(...days.map((d) => d.total), 1);
  const margin = sum.total > 0 ? Math.round((sum.profit / sum.total) * 1000) / 10 : 0;
  const prev = toMonthKey(monthStart(from - DAY));
  const next = toMonthKey(to);

  return (
    <>
      <PageHeader title="Reports" subtitle={formatMonth(from)} />
      <div className="mb-5 flex gap-2">
        <Link href={`/admin/reports?month=${prev}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
          ‹ {formatMonth(monthStart(from - DAY))}
        </Link>
        {from < thisMonth && (
          <Link href={`/admin/reports?month=${next}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
            {formatMonth(to)} ›
          </Link>
        )}
      </div>

      <div className="num grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label="Sales" value={formatMoney(sum.total)} sub={plural(sum.bills, "bill")} />
        <Card label="Profit" value={formatMoney(sum.profit)} sub={`${margin}% of sales`} tone={sum.profit < 0 ? "bad" : "ok"} />
        <Card label="Retail" value={formatMoney(sum.retail)} sub={plural(sum.retailBills, "bill")} color="retail" />
        <Card label="Wholesale" value={formatMoney(sum.wholesale)} sub={plural(sum.wholesaleBills, "bill")} color="whole" />
        <Card label="Given on credit" value={formatMoney(sum.credit)} />
        <Card label="Credit paid back" value={formatMoney(paid)} />
        <Card label="Discounts given" value={formatMoney(sum.discount)} />
        <Card label="Cost of goods sold" value={formatMoney(sum.cost)} />
      </div>
      <p className="mt-2 text-sm text-muted">Profit uses each product&apos;s cost price at the time of sale. Cancelled bills are not counted.</p>

      {sum.bills === 0 ? (
        <div className="mt-6">
          <Empty title={`No sales in ${formatMonth(from)}`} />
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-xl font-semibold">Day by day</h2>
            <ul className="num divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
              {days.map((d) => {
                // d.day counts Sri Lanka days since 1970; turn it back into that day's start
                const start = d.day * DAY - 330 * 60000;
                return (
                  <li key={d.day}>
                    <Link href={`/admin/sales?date=${toDateKey(start)}`} className="block px-4 py-3 hover:bg-paper">
                      <div className="flex justify-between gap-3">
                        <span className="font-semibold">{formatDate(start)}</span>
                        <span className="font-semibold">{formatMoney(d.total)}</span>
                      </div>
                      <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-paper" aria-hidden>
                        <div className="bg-retail" style={{ width: `${(d.retail / maxDay) * 100}%` }} />
                        <div className="bg-whole" style={{ width: `${(d.wholesale / maxDay) * 100}%` }} />
                      </div>
                      <div className="mt-1 flex justify-between text-sm text-muted">
                        <span>{plural(d.bills, "bill")}</span>
                        <span>Profit {formatMoney(d.profit)}</span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Best sellers</h2>
            <Panel className="num p-0 sm:p-0">
              <ol className="divide-y divide-line">
                {best.map((b, i) => (
                  <li key={b.name + b.unit} className="flex items-center gap-3 px-4 py-3">
                    <span className="w-5 shrink-0 text-right text-sm font-semibold text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{b.name}</span>
                      <span className="block text-sm text-muted">
                        {formatQty(b.qty)} {b.unit} sold, profit {formatMoney(b.profit)}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold">{formatMoney(b.revenue)}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </section>
        </div>
      )}
    </>
  );
}

function Card({
  label,
  value,
  sub,
  tone,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "ok" | "bad";
  color?: "retail" | "whole";
}) {
  return (
    <div className="rounded-panel border border-line bg-surface p-3.5">
      <p className="flex items-center gap-1.5 text-sm text-muted">
        {color && <span className={`size-2.5 rounded-sm ${color === "retail" ? "bg-retail" : "bg-whole"}`} aria-hidden />}
        {label}
      </p>
      <p className={`font-display text-xl font-bold ${tone === "bad" ? "text-bad" : tone === "ok" ? "text-ok" : ""}`}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}
