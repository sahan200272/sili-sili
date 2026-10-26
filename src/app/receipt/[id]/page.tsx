import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { customerBalance } from "@/lib/queries";
import { SHOP } from "@/config/shop";
import { formatMoney, formatQty } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { ReceiptPrinter } from "./receipt-printer";

export const metadata: Metadata = { title: "Receipt" };
export const dynamic = "force-dynamic";

/*
 * A bill laid out for a 58 mm thermal receipt printer (about 48 mm of printable width).
 * Opened in a hidden frame by the Print button, or on its own to preview.
 * Everything is pure black: thermal printers turn grey into speckles.
 */
export default async function ReceiptPage({ params, searchParams }: PageProps<"/receipt/[id]">) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const db = getDb();
  const sale = (await db.select().from(schema.sales).where(eq(schema.sales.id, id)).limit(1))[0];
  if (!sale) notFound();
  const [items, balance] = await Promise.all([
    db.select().from(schema.saleItems).where(eq(schema.saleItems.saleId, id)).orderBy(asc(schema.saleItems.productName)),
    sale.customerId ? customerBalance(db, sale.customerId) : Promise.resolve(0),
  ]);
  const change = sale.creditAmount === 0 && sale.cashReceived > sale.total ? sale.cashReceived - sale.total : 0;
  const itemCount = items.reduce((n, i) => n + i.qty, 0);

  return (
    <div className="receipt-page min-h-dvh bg-paper py-6 text-black print:bg-white print:py-0">
      <ReceiptPrinter autoPrint={sp.print === "1"} />
      <article
        id="receipt"
        className="num mx-auto w-[48mm] bg-white text-[11.5px] leading-[1.35] text-black shadow-sm print:shadow-none"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <header className="pb-1.5 text-center">
          <p className="text-[15px] font-bold leading-tight">{SHOP.name}</p>
          {SHOP.address && <p>{SHOP.address}</p>}
          {SHOP.phone && <p>Tel: {SHOP.phone}</p>}
        </header>

        {sale.status === "void" && (
          <p className="my-1 border-2 border-black py-0.5 text-center font-bold">CANCELLED BILL</p>
        )}

        <Rule />
        <div className="flex justify-between font-bold">
          <span>Bill #{sale.billNo}</span>
          <span>{sale.mode === "retail" ? "Retail" : "Wholesale"}</span>
        </div>
        <p>{formatDateTime(sale.createdAt)}</p>
        {sale.customerName && <p>Customer: {sale.customerName}</p>}
        <Rule />

        <ul>
          {items.map((i) => (
            <li key={i.id} className="py-0.5">
              <p className="font-bold leading-tight">{i.productName}</p>
              <div className="flex justify-between gap-1">
                <span>
                  {formatQty(i.qty)} × {formatMoney(i.unitPrice, false)}
                  {i.priceType === "wholesale" && sale.mode === "retail" ? " (wholesale)" : ""}
                </span>
                <span>{formatMoney(i.lineTotal, false)}</span>
              </div>
            </li>
          ))}
        </ul>
        <Rule />

        <Row label={`Items (${formatQty(itemCount)})`} value={formatMoney(sale.subtotal)} />
        {sale.discount > 0 && <Row label="Discount" value={`- ${formatMoney(sale.discount)}`} />}
        <div className="my-0.5 flex items-baseline justify-between text-[15px] font-bold">
          <span>TOTAL</span>
          <span>{formatMoney(sale.total)}</span>
        </div>

        {sale.creditAmount > 0 ? (
          <>
            <Row label="Paid now" value={formatMoney(sale.cashPaid)} />
            <Row label="On credit" value={formatMoney(sale.creditAmount)} bold />
          </>
        ) : (
          sale.cashReceived > 0 && (
            <>
              <Row label="Cash" value={formatMoney(sale.cashReceived)} />
              {change > 0 && <Row label="Change" value={formatMoney(change)} bold />}
            </>
          )
        )}
        {sale.customerId && balance > 0 && sale.status !== "void" && (
          <>
            <Rule />
            <Row label="Balance due now" value={formatMoney(balance)} bold />
          </>
        )}
        {sale.note && <p className="mt-1">Note: {sale.note}</p>}

        <Rule />
        <p className="pt-0.5 text-center font-bold">{SHOP.receiptFooter}</p>
        {/* A little blank paper so the tear bar doesn't cut through the last line */}
        <div className="h-[6mm]" />
      </article>

      <p className="no-print mt-4 text-center text-sm text-muted">
        This is how the receipt prints on 58 mm paper.{" "}
        <button type="button" data-print className="font-semibold text-retail underline">
          Print
        </button>
      </p>
    </div>
  );
}

function Rule() {
  return <div className="my-1 border-t border-dashed border-black" />;
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-2 ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
