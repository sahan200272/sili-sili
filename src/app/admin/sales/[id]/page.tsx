import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { LinkButton, ModeTag, Notice, PageHeader, Panel } from "@/components/ui";
import { formatMoney, formatQty } from "@/lib/money";
import { formatDateTime, toDateKey } from "@/lib/time";
import { PRICE_LABEL } from "@/lib/pricing";
import { SHOP } from "@/config/shop";
import { VoidButton } from "./void-button";
import { PrintButton } from "@/components/print-button";
import { WhatsAppButton } from "@/components/whatsapp-button";

export const metadata: Metadata = { title: "Bill" };

export default async function SalePage({ params }: PageProps<"/admin/sales/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();
  const sale = (await db.select().from(schema.sales).where(eq(schema.sales.id, id)).limit(1))[0];
  if (!sale) notFound();
  const items = await db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, id)).orderBy(asc(schema.saleItems.productName));
  const profit = sale.total - sale.costTotal;

  return (
    <>
      <PageHeader
        title={`Bill #${sale.billNo}`}
        subtitle={formatDateTime(sale.createdAt)}
        back={{ href: `/admin/sales?date=${toDateKey(sale.createdAt)}`, label: "Bills" }}
        actions={
          <>
            <PrintButton href={`/receipt/${sale.id}`}>Print bill</PrintButton>
            <WhatsAppButton saleId={sale.id} />
            {sale.customerId && (
              <LinkButton href={`/admin/customers/${sale.customerId}`} variant="outline">
                {sale.customerName}
              </LinkButton>
            )}
          </>
        }
      />
      {sale.status === "void" && (
        <div className="mb-4">
          <Notice>This bill was cancelled. Its stock was put back and its credit removed.</Notice>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        {/* On-screen bill */}
        <Panel className="num">
          <div className="border-b border-dashed border-line-strong pb-3 text-center">
            <p className="font-display text-xl font-bold">{SHOP.name}</p>
            {SHOP.phone_1 && <p className="text-sm text-muted">{SHOP.phone_1}</p>}
            {SHOP.phone_2 && <p className="text-sm text-muted">{SHOP.phone_2}</p>}
            <p className="mt-1 text-sm text-muted">
              Bill #{sale.billNo}, {formatDateTime(sale.createdAt)}
            </p>
            <div className="mt-2 flex justify-center gap-2">
              <ModeTag mode={sale.mode} />
              {sale.customerName && <span className="text-sm font-semibold">{sale.customerName}</span>}
            </div>
          </div>
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block">{i.productName}</span>
                  <span className="block text-sm text-muted">
                    {formatQty(i.qty)} {i.unit} × {formatMoney(i.unitPrice)}
                    {i.priceType !== sale.mode && ` (${PRICE_LABEL[i.priceType]})`}
                  </span>
                </span>
                <span className="shrink-0 font-semibold">{formatMoney(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-dashed border-line-strong pt-3">
            {sale.discount > 0 && (
              <>
                <Row label="Items" value={formatMoney(sale.subtotal)} />
                <Row label="Discount" value={`- ${formatMoney(sale.discount)}`} />
              </>
            )}
            <div className="flex items-end justify-between">
              <dt className="font-semibold">Total</dt>
              <dd className="font-display text-2xl font-extrabold">{formatMoney(sale.total)}</dd>
            </div>
            {sale.creditAmount > 0 ? (
              <>
                <Row label="Paid now" value={formatMoney(sale.cashPaid)} />
                <Row label="On credit" value={formatMoney(sale.creditAmount)} />
              </>
            ) : (
              sale.cashReceived > sale.total && (
                <>
                  <Row label="Cash received" value={formatMoney(sale.cashReceived)} />
                  <Row label="Change" value={formatMoney(sale.cashReceived - sale.total)} />
                </>
              )
            )}
          </dl>
          {sale.note && <p className="mt-3 text-sm text-muted">Note: {sale.note}</p>}
        </Panel>

        {user.role === "owner" && (
          <div className="space-y-4">
            <Panel className="num">
              <p className="text-sm text-muted">Profit on this bill</p>
              <p className={`font-display text-2xl font-bold ${profit < 0 ? "text-bad" : "text-ok"}`}>{formatMoney(profit)}</p>
              <p className="text-sm text-muted">Cost {formatMoney(sale.costTotal)}</p>
            </Panel>
            {sale.status !== "void" && <VoidButton id={sale.id} />}
          </div>
        )}
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
