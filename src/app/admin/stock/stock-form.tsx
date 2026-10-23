"use client";
import { useActionState, useState } from "react";
import { addStock, type StockState } from "./actions";
import { Field, Input, Notice, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { centsToInput, formatQty } from "@/lib/money";

type P = { id: string; name: string; unit: string; stock: number; costPrice: number };

export function StockForm({ products, initialId }: { products: P[]; initialId?: string }) {
  const [state, action] = useActionState<StockState, FormData>(addStock, {});
  const [pid, setPid] = useState(initialId ?? "");
  const selected = products.find((p) => p.id === pid);

  return (
    // key resets the inputs after each successful save
    <form key={state.key} action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Product" className="sm:col-span-2">
        <Select name="productId" value={pid} onChange={(e) => setPid(e.target.value)} required>
          <option value="">Choose a product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        {selected && (
          <span className="mt-1 block text-sm text-muted">
            Now in stock: <span className="num">{formatQty(selected.stock)}</span> {selected.unit}
          </span>
        )}
      </Field>
      <Field label={`Quantity received${selected ? ` (${selected.unit})` : ""}`}>
        <Input name="qty" inputMode="decimal" defaultValue={state.values?.qty} className="num" required />
      </Field>
      <Field label="Cost price per unit (Rs)" hint="Optional. Updates the product's cost price.">
        <Input
          name="costPrice"
          inputMode="decimal"
          className="num"
          defaultValue={state.values?.costPrice}
          placeholder={selected?.costPrice ? centsToInput(selected.costPrice) : ""}
        />
      </Field>
      <Field label="Supplier">
        <Input name="supplier" defaultValue={state.values?.supplier} placeholder="Optional" />
      </Field>
      <Field label="Note">
        <Input name="note" defaultValue={state.values?.note} placeholder="Optional" />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        {state.error && <Notice>{state.error}</Notice>}
        {state.ok && <Notice tone="ok">{state.ok}</Notice>}
        <SubmitButton className="w-full sm:w-auto">Add to stock</SubmitButton>
      </div>
    </form>
  );
}
