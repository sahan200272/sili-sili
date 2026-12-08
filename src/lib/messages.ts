import "server-only";
import { SHOP } from "@/config/shop";
import type { Sale, SaleItem } from "@/db/schema";
import { formatMoney, formatQty } from "./money";
import { formatDate, formatDateTime } from "./time";
import type { DaySummary } from "./queries";

/* WhatsApp messages. *text* shows bold in WhatsApp. */

export function billMessage(sale: Sale, items: SaleItem[], balance: number): string {
  const out: string[] = [];
  out.push(`*${SHOP.name}*`);
  if (SHOP.phone_1) out.push(`Tel: ${SHOP.phone_1}`);
  if (SHOP.phone_2) out.push(`Tel: ${SHOP.phone_2}`);
  out.push("");
  if (sale.status === "void") out.push("*CANCELLED BILL*");
  out.push(`*Bill #${sale.billNo}* (${sale.mode === "retail" ? "Retail" : "Wholesale"})`);
  out.push(formatDateTime(sale.createdAt));
  if (sale.customerName) out.push(`Customer: ${sale.customerName}`);
  out.push("");
  for (const i of items) {
    out.push(i.productName);
    out.push(`   ${formatQty(i.qty)} ${i.unit} × ${formatMoney(i.unitPrice, false)} = ${formatMoney(i.lineTotal, false)}`);
  }
  out.push("");
  if (sale.discount > 0) {
    out.push(`Items: ${formatMoney(sale.subtotal)}`);
    out.push(`Discount: -${formatMoney(sale.discount)}`);
  }
  out.push(`*Total: ${formatMoney(sale.total)}*`);
  if (sale.creditAmount > 0) {
    if (sale.cashPaid > 0) out.push(`Paid now: ${formatMoney(sale.cashPaid)}`);
    out.push(`*On credit: ${formatMoney(sale.creditAmount)}*`);
  } else if (sale.cashReceived > 0) {
    out.push(`Paid: ${formatMoney(sale.total)}`);
  }
  if (sale.customerId && balance > 0 && sale.status !== "void") {
    out.push("");
    out.push(`*Your balance due now: ${formatMoney(balance)}*`);
  }
  if (sale.note) out.push(`Note: ${sale.note}`);
  out.push("");
  out.push(SHOP.receiptFooter);
  return out.join("\n");
}

export function dayMessage(dayStart: number, s: DaySummary, withProfit: boolean): string {
  const t = s.totals;
  const out: string[] = [];
  out.push(`*${SHOP.name}*`);
  out.push(`*Day summary: ${formatDate(dayStart)}*`);
  out.push(`${t.bills} bills (${t.retailBills} retail, ${t.wholesaleBills} wholesale)`);
  out.push("");
  if (s.products.length === 0) out.push("No sales.");
  for (const p of s.products) {
    out.push(`${p.name}: ${formatQty(p.qty)} ${p.unit} = ${formatMoney(p.amount)}`);
  }
  out.push("");
  if (t.discount > 0) out.push(`Discounts: -${formatMoney(t.discount)}`);
  out.push(`*Total sales: ${formatMoney(t.total)}*`);
  out.push(`Retail: ${formatMoney(t.retail)}`);
  out.push(`Wholesale: ${formatMoney(t.wholesale)}`);
  out.push("");
  out.push(`Cash from bills: ${formatMoney(t.cashPaid)}`);
  out.push(`Credit paid back: ${formatMoney(s.paidBack)}`);
  out.push(`*Cash in: ${formatMoney(s.cashIn)}*`);
  out.push(`Given on credit: ${formatMoney(t.credit)}`);
  if (withProfit) out.push(`Profit: ${formatMoney(t.profit)}`);
  if (s.cancelled > 0) out.push(`Cancelled bills: ${s.cancelled} (not counted)`);
  return out.join("\n");
}
