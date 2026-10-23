"use client";
import { useActionState, useState } from "react";
import { saveCustomer, type CustomerState } from "./actions";
import { Field, Input, Notice, Textarea } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { cn } from "@/lib/cn";
import type { Customer } from "@/db/schema";

export function CustomerForm({ customer }: { customer?: Customer }) {
  const [state, action] = useActionState<CustomerState, FormData>(saveCustomer, {});
  const [type, setType] = useState<"retail" | "wholesale">(customer?.type ?? "retail");
  const v = (k: string, fallback?: string | null) => state.values?.[k] ?? fallback ?? "";
  return (
    <form key={state.key} action={action} className="max-w-xl space-y-4">
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <input type="hidden" name="type" value={type} />
      {state.error && <Notice>{state.error}</Notice>}
      <Field label="Name">
        <Input name="name" defaultValue={v("name", customer?.name)} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" hint="Optional">
          <Input name="phone" inputMode="tel" defaultValue={v("phone", customer?.phone)} />
        </Field>
        <Field label="Shop name" hint="Optional">
          <Input name="shopName" defaultValue={v("shopName", customer?.shopName)} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Usually buys</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["retail", "wholesale"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                "min-h-11 rounded-field border font-semibold",
                type === t
                  ? t === "retail"
                    ? "border-retail bg-retail-soft text-retail-deep"
                    : "border-whole bg-whole-soft text-whole-deep"
                  : "border-line-strong bg-surface",
              )}
            >
              {t === "retail" ? "Retail" : "Wholesale"}
            </button>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">Choosing this customer on a bill switches to these prices.</p>
      </fieldset>
      {!customer && (
        <Field label="Money they already owe (Rs)" hint="From your old credit book. Leave empty if nothing.">
          <Input name="opening" inputMode="decimal" defaultValue={v("opening")} className="num" />
        </Field>
      )}
      <Field label="Notes" hint="Optional">
        <Textarea name="notes" defaultValue={v("notes", customer?.notes)} />
      </Field>
      <SubmitButton>{customer ? "Save changes" : "Add customer"}</SubmitButton>
    </form>
  );
}
