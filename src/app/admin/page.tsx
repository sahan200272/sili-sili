import Link from "next/link";
import type { Metadata } from "next";
import { desc, gte } from "drizzle-orm";
import { ClipboardList, PackagePlus, ReceiptText, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { lowStock, paymentsReceived, salesSummary, totalOwed } from "@/lib/queries";
import { LinkButton, ModeTag, Panel, StockBadge } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { DAY, dayStart, formatDate, formatTime, requestTime } from "@/lib/time";
import { stockStatus } from "@/lib/stock";

export const metadata: Metadata = { title: "Home" };

export default async function Dashboard() {
  const user = await requireUser();
  const db = getDb();
  const now = requestTime();
  const today = dayStart(now);
  const [sum, yesterday, paid, owed, low, recent] = await Promise.all([
    salesSummary(db, today, today + DAY),
    salesSummary(db, today - DAY, today),
    paymentsReceived(db, today, today + DAY),
    totalOwed(db),
    lowStock(db, 6),
    db.select().from(schema.sales).where(gte(schema.sales.createdAt, today)).orderBy(desc(schema.sales.createdAt)).limit(5),
  ]);
  const cashIn = sum.cashPaid + paid;
  const isOwner = user.role === "owner";
  const share = sum.total > 0 ? Math.round((sum.retail / sum.total) * 100) : 0;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-muted">{formatDate(now)}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Today at the shop</h1>
        </div>
        <LinkButton href="/admin/billing" className="min-h-12 px-6 text-lg">
          <ReceiptText className="size-5" aria-hidden /> New bill
        </LinkButton>
      </div>

      {/* Today's sales, split by retail and wholesale */}
      <Panel className="num">
        <p className="text-muted">Sales today</p>
        <p className="font-display text-5xl font-extrabold leading-tight">{formatMoney(sum.total)}</p>
        <p className="text-sm text-muted">
          {sum.bills} {sum.bills === 1 ? "bill" : "bills"}. Yesterday {formatMoney(yesterday.total)}.
        </p>
        {sum.total > 0 && (
          <div className="mt-4" aria-hidden>
            <div className="flex h-3 overflow-hidden rounded-full bg-whole">
              <div className="bg-retail" style={{ width: `${share}%` }} />
            </div>
          </div>
        )}
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="flex items-center gap-1.5 text-sm font-semibold text-retail-deep">
              <span className="size-2.5 rounded-sm bg-retail" /> Retail ({sum.retailBills})
            </dt>
            <dd className="font-display text-xl font-bold">{formatMoney(sum.retail)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-sm font-semibold text-whole-deep">
              <span className="size-2.5 rounded-sm bg-whole" /> Wholesale ({sum.wholesaleBills})
            </dt>
            <dd className="font-display text-xl font-bold">{formatMoney(sum.wholesale)}</dd>
          </div>
        </dl>
      </Panel>

      <div className="num mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Money in today" value={formatMoney(cashIn)} hint={paid > 0 ? `incl. ${formatMoney(paid)} credit paid back` : "Cash from bills"} />
        <Stat label="Given on credit today" value={formatMoney(sum.credit)} />
        {isOwner && <Stat label="Profit today" value={formatMoney(sum.profit)} tone={sum.profit < 0 ? "bad" : "ok"} />}
        <Stat label="All customers owe" value={formatMoney(owed)} tone={owed > 0 ? "bad" : undefined} href="/admin/customers?f=owing" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Running low</h2>
            <Link href="/admin/products?f=low" className="text-sm font-semibold text-retail hover:underline">
              See all
            </Link>
          </div>
          {low.length === 0 ? (
            <p className="rounded-panel border border-line bg-surface px-4 py-4 text-muted">Everything is well stocked.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
              {low.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/stock?product=${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                    <span className="min-w-0">
                      <span className="block font-semibold">{p.name}</span>
                      <span className="num block text-sm text-muted">
                        {formatQty(p.stock)} {p.unit} left
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <StockBadge status={stockStatus(p.stock, p.lowStockLevel)} />
                      <PackagePlus className="size-5 text-muted" aria-label="Add stock" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Latest bills</h2>
            <Link href="/admin/sales" className="text-sm font-semibold text-retail hover:underline">
              See all
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="rounded-panel border border-line bg-surface px-4 py-4 text-muted">No bills yet today.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/admin/sales/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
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
                    <span className="num shrink-0 font-semibold">{formatMoney(r.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <LinkButton href="/admin/sales/summary" variant="outline">
          <ClipboardList className="size-5" aria-hidden /> End of day summary
        </LinkButton>
        <LinkButton href="/admin/stock" variant="outline">
          <PackagePlus className="size-5" aria-hidden /> Stock in
        </LinkButton>
        <LinkButton href="/admin/customers/new" variant="outline">
          <UserPlus className="size-5" aria-hidden /> Add customer
        </LinkButton>
      </div>
    </>
  );
}

function Stat({ label, value, hint, tone, href }: { label: string; value: string; hint?: string; tone?: "ok" | "bad"; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className={`font-display text-xl font-bold ${tone === "bad" ? "text-bad" : tone === "ok" ? "text-ok" : ""}`}>{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </>
  );
  const cls = "block rounded-panel border border-line bg-surface p-3.5";
  return href ? (
    <Link href={href} className={`${cls} hover:border-line-strong`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
