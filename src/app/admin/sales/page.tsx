import Link from "next/link";
import type { Metadata } from "next";
import { and, desc, gte, lt } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { Empty, LinkButton, ModeTag, PageHeader, inputClass } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { DAY, dayStart, formatDate, formatTime, fromDateKey, requestTime, toDateKey } from "@/lib/time";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Bills" };

export default async function SalesPage({ searchParams }: PageProps<"/admin/sales">) {
  await requireUser();
  const sp = await searchParams;
  const today = dayStart(requestTime());
  const start = (typeof sp.date === "string" && fromDateKey(sp.date)) || today;
  const s = schema.sales;
  const rows = await getDb()
    .select()
    .from(s)
    .where(and(gte(s.createdAt, start), lt(s.createdAt, start + DAY)))
    .orderBy(desc(s.createdAt));

  const done = rows.filter((r) => r.status === "completed");
  const total = done.reduce((t, r) => t + r.total, 0);
  const isToday = start === today;

  return (
    <>
      <PageHeader
        title="Bills"
        subtitle={isToday ? "Today" : formatDate(start)}
        actions={
          <LinkButton href={`/admin/sales/summary?date=${toDateKey(start)}`} variant="outline">
            Day summary
          </LinkButton>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={`/admin/sales?date=${toDateKey(start - DAY)}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
          ‹ Previous day
        </Link>
        {!isToday && (
          <Link href={`/admin/sales?date=${toDateKey(start + DAY)}`} className="rounded-field border border-line-strong bg-surface px-3 py-2 font-semibold">
            Next day ›
          </Link>
        )}
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={toDateKey(start)} max={toDateKey(today)} className={cn(inputClass, "w-auto")} aria-label="Pick a date" />
          <button className="rounded-field bg-ink px-3 font-semibold text-white">Go</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <Empty title={isToday ? "No bills yet today" : "No bills on this day"}>
          {isToday && (
            <Link href="/admin/billing" className="font-semibold text-retail hover:underline">
              Make a bill
            </Link>
          )}
        </Empty>
      ) : (
        <>
          <p className="num mb-3 text-muted">
            {done.length} {done.length === 1 ? "bill" : "bills"}, total{" "}
            <span className="font-semibold text-ink">{formatMoney(total)}</span>
          </p>
          <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/sales/${r.id}`} className={cn("flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper", r.status === "void" && "opacity-55")}>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="num font-semibold">#{r.billNo}</span>
                      <ModeTag mode={r.mode} />
                      {r.status === "void" && <span className="text-xs font-semibold text-bad">Cancelled</span>}
                    </span>
                    <span className="block text-sm text-muted">
                      {formatTime(r.createdAt)}
                      {r.customerName ? `, ${r.customerName}` : ""}
                    </span>
                  </span>
                  <span className="num shrink-0 text-right">
                    <span className={cn("block font-semibold", r.status === "void" && "line-through")}>{formatMoney(r.total)}</span>
                    {r.creditAmount > 0 && r.status !== "void" && (
                      <span className="block text-xs font-semibold text-warn">{formatMoney(r.creditAmount)} on credit</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
