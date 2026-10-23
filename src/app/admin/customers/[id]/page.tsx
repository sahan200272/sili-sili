import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { MessageCircle, Phone, ReceiptText } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { customerBalance } from "@/lib/queries";
import { LinkButton, ModeTag, PageHeader, Panel } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/cn";
import { SHOP } from "@/config/shop";
import { PaymentForm, RemoveSpecial, SpecialPriceForm } from "./customer-tools";

export const metadata: Metadata = { title: "Customer" };

/** 0771234567 -> 94771234567 for WhatsApp links */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("94")) return d;
  if (d.startsWith("0")) return "94" + d.slice(1);
  return d;
}

export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();
  const c = (await db.select().from(schema.customers).where(eq(schema.customers.id, id)).limit(1))[0];
  if (!c) notFound();

  const [balance, entries, specials, products] = await Promise.all([
    customerBalance(db, id),
    db
      .select({
        id: schema.ledger.id,
        type: schema.ledger.type,
        amount: schema.ledger.amount,
        note: schema.ledger.note,
        saleId: schema.ledger.saleId,
        createdAt: schema.ledger.createdAt,
        billNo: schema.sales.billNo,
      })
      .from(schema.ledger)
      .leftJoin(schema.sales, eq(schema.sales.id, schema.ledger.saleId))
      .where(eq(schema.ledger.customerId, id))
      .orderBy(desc(schema.ledger.createdAt))
      .limit(50),
    db
      .select({
        productId: schema.customerPrices.productId,
        price: schema.customerPrices.price,
        name: schema.products.name,
        unit: schema.products.unit,
        retailPrice: schema.products.retailPrice,
        wholesalePrice: schema.products.wholesalePrice,
      })
      .from(schema.customerPrices)
      .innerJoin(schema.products, eq(schema.products.id, schema.customerPrices.productId))
      .where(eq(schema.customerPrices.customerId, id))
      .orderBy(asc(schema.products.name)),
    db
      .select({
        id: schema.products.id,
        name: schema.products.name,
        retailPrice: schema.products.retailPrice,
        wholesalePrice: schema.products.wholesalePrice,
      })
      .from(schema.products)
      .where(eq(schema.products.isActive, true))
      .orderBy(asc(schema.products.name)),
  ]);

  const reminder =
    c.phone && balance > 0
      ? `https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(
          `Hello ${c.name}, this is ${SHOP.name}. Your balance due is ${formatMoney(balance)}. Thank you.`,
        )}`
      : null;
  const isOwner = user.role === "owner";

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <ModeTag mode={c.type} />
            {c.shopName}
          </span>
        }
        back={{ href: "/admin/customers", label: "Customers" }}
        actions={
          isOwner && (
            <LinkButton href={`/admin/customers/${id}/edit`} variant="outline">
              Edit
            </LinkButton>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel>
            <p className="text-muted">{balance > 0 ? "Owes" : balance < 0 ? "Paid in advance" : "Balance"}</p>
            <p
              className={cn(
                "num font-display text-4xl font-extrabold",
                balance > 0 ? "text-bad" : balance < 0 ? "text-ok" : "text-ink",
              )}
            >
              {formatMoney(Math.abs(balance))}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <LinkButton href={`/admin/billing?customer=${id}`} variant={c.type === "wholesale" ? "whole" : "primary"}>
                <ReceiptText className="size-5" aria-hidden /> New bill
              </LinkButton>
              {c.phone && (
                <LinkButton href={`tel:${c.phone}`} variant="outline">
                  <Phone className="size-5" aria-hidden /> Call
                </LinkButton>
              )}
              {reminder && (
                <LinkButton href={reminder} variant="outline" target="_blank" rel="noopener">
                  <MessageCircle className="size-5" aria-hidden /> WhatsApp reminder
                </LinkButton>
              )}
            </div>
          </Panel>

          <section>
            <h2 className="mb-3 text-xl font-semibold">Credit history</h2>
            {entries.length === 0 ? (
              <p className="text-muted">No credit given yet.</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                {entries.map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {e.type === "sale" ? (
                          e.saleId ? (
                            <Link href={`/admin/sales/${e.saleId}`} className="hover:underline">
                              Bill #{e.billNo} on credit
                            </Link>
                          ) : (
                            "Bill on credit"
                          )
                        ) : e.type === "payment" ? (
                          "Payment received"
                        ) : (
                          (e.note ?? "Balance change")
                        )}
                      </p>
                      {e.note && e.type !== "adjustment" && <p className="text-sm text-muted">{e.note}</p>}
                      <p className="text-sm text-muted">{formatDateTime(e.createdAt)}</p>
                    </div>
                    <p className={cn("num shrink-0 font-semibold", e.amount > 0 ? "text-bad" : "text-ok")}>
                      {e.amount > 0 ? "+" : "−"}
                      {formatMoney(Math.abs(e.amount))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <Panel>
            <h2 className="mb-3 text-lg font-semibold">Payment or balance change</h2>
            <PaymentForm customerId={id} balance={balance} />
          </Panel>
          <Panel>
            <h2 className="text-lg font-semibold">Special prices</h2>
            <p className="mt-1 text-sm text-muted">Used automatically when {c.name} is chosen on a bill.</p>
            {specials.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {specials.map((s) => (
                  <li key={s.productId} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{s.name}</span>
                      <span className="num block text-sm">
                        <span className="font-semibold text-warn">{formatMoney(s.price)}</span>
                        <span className="text-muted"> / {s.unit}</span>
                      </span>
                    </span>
                    {isOwner && <RemoveSpecial customerId={id} productId={s.productId} name={s.name} />}
                  </li>
                ))}
              </ul>
            )}
            {isOwner && (
              <div className="mt-4">
                <SpecialPriceForm customerId={id} products={products} />
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
