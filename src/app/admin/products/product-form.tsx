"use client";
import { useActionState, useState } from "react";
import { saveProduct, type ProductState } from "./actions";
import { Field, Input, Notice, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { UNITS } from "@/config/shop";
import { centsToInput, formatMoney, parseMoney } from "@/lib/money";
import type { Category, Product } from "@/db/schema";

export function ProductForm({ product, categories }: { product?: Product; categories: Category[] }) {
  const [state, action] = useActionState<ProductState, FormData>(saveProduct, {});
  const fe = state.fieldErrors ?? {};
  const v = (k: string, fallback?: string | null) => state.values?.[k] ?? fallback ?? "";
  const [newCat, setNewCat] = useState(categories.length === 0);
  const [retail, setRetail] = useState(centsToInput(product?.retailPrice));
  const [whole, setWhole] = useState(centsToInput(product?.wholesalePrice));
  const [cost, setCost] = useState(centsToInput(product?.costPrice || null));

  const r = parseMoney(retail);
  const w = parseMoney(whole);
  const c = parseMoney(cost);
  const units = UNITS.includes(product?.unit as (typeof UNITS)[number]) || !product ? UNITS : [...UNITS, product.unit];

  return (
    <form key={state.key} action={action} className="space-y-6" noValidate>
      {product && <input type="hidden" name="id" value={product.id} />}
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
      </fieldset>

      <fieldset className="grid gap-4 rounded-panel border border-line p-4 sm:grid-cols-2">
        <legend className="px-1 font-display text-lg font-semibold">Prices (Rs)</legend>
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
        <Field label="Cost price (what you pay)" error={fe.costPrice} hint="Used for profit. Never shown to customers.">
          <Input name="costPrice" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} className="num" />
        </Field>
        {r != null && w != null && (
          <p className="text-sm text-muted sm:col-span-2">
            {w > r && <span className="font-semibold text-warn">Wholesale is higher than retail. </span>}
            {c != null && c > 0 && (
              <>
                Profit per unit: retail {formatMoney(r - c)}, wholesale {formatMoney(w - c)}.
              </>
            )}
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
