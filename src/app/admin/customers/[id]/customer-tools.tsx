"use client";
import { useActionState, useState, useTransition } from "react";
import { X } from "lucide-react";
import { deleteCustomer, recordPayment, removeSpecialPrice, setSpecialPrice, type CustomerState } from "../actions";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";

export function PaymentForm({ customerId, balance }: { customerId: string; balance: number }) {
  const [state, action] = useActionState<CustomerState, FormData>(recordPayment, {});
  const [kind, setKind] = useState<"payment" | "charge">("payment");
  return (
    <form key={state.key} action={action} className="space-y-3">
      <input type="hidden" name="customerId" value={customerId} />
      <input type="hidden" name="kind" value={kind} />
      <div className="grid grid-cols-2 gap-1 rounded-field bg-paper p-1">
        {(
          [
            ["payment", "They paid"],
            ["charge", "Add to balance"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn("min-h-10 rounded-[0.5rem] text-sm font-semibold", kind === k ? "bg-surface shadow-sm ring-1 ring-line-strong" : "text-muted")}
          >
            {label}
          </button>
        ))}
      </div>
      <Field label="Amount (Rs)">
        <Input name="amount" inputMode="decimal" defaultValue={state.values?.amount} className="num" placeholder={kind === "payment" && balance > 0 ? formatMoney(balance, false) : ""} />
      </Field>
      <Field label="Note">
        <Input name="note" defaultValue={state.values?.note} placeholder="Optional" />
      </Field>
      {state.error && <Notice>{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton className="w-full">{kind === "payment" ? "Record payment" : "Add to balance"}</SubmitButton>
    </form>
  );
}

export function SpecialPriceForm({
  customerId,
  products,
}: {
  customerId: string;
  products: { id: string; name: string; retailPrice: number; wholesalePrice: number }[];
}) {
  const [state, action] = useActionState<CustomerState, FormData>(setSpecialPrice, {});
  const [pid, setPid] = useState("");
  const p = products.find((x) => x.id === pid);
  return (
    <form key={state.key} action={action} className="space-y-3">
      <input type="hidden" name="customerId" value={customerId} />
      <Field label="Product">
        <Select name="productId" value={pid} onChange={(e) => setPid(e.target.value)}>
          <option value="">Choose a product</option>
          {products.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Their price (Rs)"
        hint={p ? `Retail ${formatMoney(p.retailPrice)}, wholesale ${formatMoney(p.wholesalePrice)}` : undefined}
      >
        <Input name="price" inputMode="decimal" defaultValue={state.values?.price} className="num" />
      </Field>
      {state.error && <Notice>{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton variant="outline" className="w-full">
        Save special price
      </SubmitButton>
    </form>
  );
}

export function RemoveSpecial({ customerId, productId, name }: { customerId: string; productId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => removeSpecialPrice(customerId, productId))}
      className="grid size-9 place-items-center rounded-full text-muted hover:bg-bad-soft hover:text-bad"
      aria-label={`Remove special price for ${name}`}
    >
      <X className="size-4" aria-hidden />
    </button>
  );
}

export function DeleteCustomer({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="danger"
      className="mt-3"
      disabled={pending}
      onClick={() => confirm(`Delete ${name}? This can't be undone.`) && start(() => deleteCustomer(id))}
    >
      Delete {name}
    </Button>
  );
}
