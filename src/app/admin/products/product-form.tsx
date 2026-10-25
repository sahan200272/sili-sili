"use client";
import { useActionState, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";
import { saveProduct, type ProductState } from "./actions";
import { Field, Input, Notice, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { UNITS } from "@/config/shop";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import type { Category, Product } from "@/db/schema";
import { SALE_TYPE_LABEL, type SaleType } from "@/lib/pricing";
import { cn } from "@/lib/cn";
import { beep, isField, useBarcodeScanner } from "@/lib/use-barcode-scanner";

export function ProductForm({
  product,
  categories,
  initialBarcode,
  afterSave,
}: {
  product?: Product;
  categories: Category[];
  /** Barcode scanned on the billing screen that no product had yet */
  initialBarcode?: string;
  /** "billing" = go back to the bill and add this product after saving */
  afterSave?: "billing";
}) {
  const [state, action] = useActionState<ProductState, FormData>(saveProduct, {});
  const fe = state.fieldErrors ?? {};
  const v = (k: string, fallback?: string | null) => state.values?.[k] ?? fallback ?? "";
  const [newCat, setNewCat] = useState(categories.length === 0);
  const [retail, setRetail] = useState(centsToInput(product?.retailPrice));
  const [whole, setWhole] = useState(centsToInput(product?.wholesalePrice));
  const [cost, setCost] = useState(centsToInput(product?.costPrice || null));
  const [saleType, setSaleType] = useState<SaleType>(product?.saleType ?? "both");
  const sellsRetail = saleType !== "wholesale";
  const sellsWholesale = saleType !== "retail";
  const [barcode, setBarcode] = useState(state.values?.barcode ?? product?.barcode ?? initialBarcode ?? "");
  const barcodeInput = useRef<HTMLInputElement>(null);

  // Scanning on this page fills the barcode, unless another box is being typed in
  useBarcodeScanner(({ code, target }) => {
    if (isField(target) && target !== barcodeInput.current) return false;
    setBarcode(code);
    barcodeInput.current?.focus();
    beep();
    return true;
  });

  const r = parseMoney(retail);
  const w = parseMoney(whole);
  const c = parseMoney(cost);
  const units = UNITS.includes(product?.unit as (typeof UNITS)[number]) || !product ? UNITS : [...UNITS, product.unit];

  return (
    <form key={state.key} action={action} className="space-y-6" noValidate>
      {product && <input type="hidden" name="id" value={product.id} />}
      {afterSave && <input type="hidden" name="after" value={afterSave} />}
      {state.error && <Notice>{state.error}</Notice>}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" error={fe.name} className="sm:col-span-2">
          <Input name="name" defaultValue={v("name", product?.name)} placeholder="e.g. Shopping bag 12 × 18" required />
        </Field>

        <Field label="Category">
          {newCat ? (
            <Input name="newCategory" defaultValue={v("newCategory")} placeholder="New category name" />
          ) : (
            <Select name="categoryId" defaultValue={v("categoryId", product?.categoryId)}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          {categories.length > 0 && (
            <button type="button" onClick={() => setNewCat(!newCat)} className="mt-1 text-sm font-semibold text-retail hover:underline">
              {newCat ? "Choose an existing category" : "Add a new category"}
            </button>
          )}
        </Field>

        <Field label="Sold by">
          <Select name="unit" defaultValue={v("unit", product?.unit ?? "packet")}>
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Barcode" error={fe.barcode} hint="Scan the product's barcode, or type the number. Optional." className="sm:col-span-2">
          <div className="relative">
            <ScanBarcode className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              ref={barcodeInput}
              name="barcode"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              // The scanner ends with Enter; don't let it submit the form half filled
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Scan now"
              className="num pl-10"
            />
          </div>
        </Field>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-display text-lg font-semibold">Sold as</legend>
        <input type="hidden" name="saleType" value={saleType} />
        <div className="grid grid-cols-3 gap-1 rounded-field bg-surface p-1 ring-1 ring-line" role="radiogroup" aria-label="Sold as">
          {(["both", "retail", "wholesale"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={saleType === t}
              onClick={() => setSaleType(t)}
              className={cn(
                "min-h-11 rounded-[0.5rem] px-1 text-sm font-semibold leading-tight",
                saleType === t
                  ? t === "retail"
                    ? "bg-retail text-white"
                    : t === "wholesale"
                      ? "bg-whole text-white"
                      : "bg-ink text-white"
                  : "text-muted hover:bg-paper",
              )}
            >
              {SALE_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-muted">
          {saleType === "both" && "Shows on both retail and wholesale bills, each with its own price."}
          {saleType === "retail" && "Only on retail bills and the retail list. There is no wholesale price."}
          {saleType === "wholesale" && "Only on wholesale bills and the wholesale list. There is no retail price."}
        </p>
      </fieldset>

      <fieldset className="grid gap-4 rounded-panel border border-line p-4 sm:grid-cols-2">
        <legend className="px-1 font-display text-lg font-semibold">Prices (Rs)</legend>
        {sellsRetail && (
          <Field label="Retail price" error={fe.retailPrice}>
            <Input
              name="retailPrice"
              inputMode="decimal"
              value={retail}
              onChange={(e) => setRetail(e.target.value)}
              className="border-retail/50 num"
              required
            />
          </Field>
        )}
        {sellsWholesale && (
          <Field label="Wholesale price" error={fe.wholesalePrice}>
            <Input
              name="wholesalePrice"
              inputMode="decimal"
              value={whole}
              onChange={(e) => setWhole(e.target.value)}
              className="border-whole/50 num"
              required
            />
          </Field>
        )}
        {saleType === "both" && (
          <Field
            label="Wholesale price from (quantity)"
            error={fe.wholesaleMinQty}
            hint="On a retail bill, buying this many or more gets the wholesale price. Leave empty to turn off."
          >
            <Input
              name="wholesaleMinQty"
              inputMode="decimal"
              defaultValue={v("wholesaleMinQty", product?.wholesaleMinQty ? String(product.wholesaleMinQty) : "")}
              className="num"
            />
          </Field>
        )}
        <Field label="Cost price (what you pay)" error={fe.costPrice} hint="Used for profit. Never shown to customers.">
          <Input name="costPrice" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className="num" />
        </Field>
        {c != null && c > 0 && ((sellsRetail && r != null) || (sellsWholesale && w != null)) && (
          <p className="text-sm text-muted sm:col-span-2">
            {saleType === "both" && r != null && w != null && w > r && (
              <span className="font-semibold text-warn">Wholesale is higher than retail. </span>
            )}
            Profit per unit:{" "}
            {[
              sellsRetail && r != null && `retail ${formatMoney(r - c)}`,
              sellsWholesale && w != null && `wholesale ${formatMoney(w - c)}`,
            ]
              .filter(Boolean)
              .join(", ")}
            .
          </p>
        )}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        {!product && (
          <Field label="Stock you have now" error={fe.stock} hint="Leave empty if none.">
            <Input name="stock" inputMode="decimal" defaultValue={v("stock")} className="num" />
          </Field>
        )}
        <Field
          label="Warn me when stock falls to"
          error={fe.lowStockLevel}
          hint="Shows as “Low stock”. Leave empty to turn off."
        >
          <Input
            name="lowStockLevel"
            inputMode="decimal"
            defaultValue={v("lowStockLevel", product?.lowStockLevel ? String(product.lowStockLevel) : "")}
            className="num"
          />
        </Field>
        <label className="flex items-start gap-3 sm:col-span-2">
          <input
            type="checkbox"
            name="isPublic"
            defaultChecked={state.values ? state.values.isPublic === "on" : (product?.isPublic ?? true)}
            className="mt-1 size-5 accent-retail"
          />
          <span>
            <span className="block font-semibold">Show on the public page</span>
            <span className="block text-sm text-muted">Customers can see the price and whether it is in stock.</span>
          </span>
        </label>
      </fieldset>

      <SubmitButton className="w-full sm:w-auto">{product ? "Save changes" : "Add product"}</SubmitButton>
    </form>
  );
}
