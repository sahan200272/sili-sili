"use client";
import { useActionState, useTransition } from "react";
import { correctStock, deleteProduct, setArchived, type ProductState } from "../actions";
import { Button, Field, Input, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function StockCorrection({ id, current }: { id: string; current: number }) {
  const [state, action] = useActionState<ProductState, FormData>(correctStock, {});
  return (
    <form key={state.key} action={action} className="mt-4 space-y-3 border-t border-line pt-4">
      <input type="hidden" name="id" value={id} />
      <Field label="Counted stock" hint="Counted the shelf and the number is different? Enter the real number.">
        <Input name="counted" inputMode="decimal" defaultValue={state.values?.counted ?? String(current)} className="num" />
      </Field>
      {state.error && <Notice>{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton variant="outline" className="w-full">
        Update stock
      </SubmitButton>
    </form>
  );
}

export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={archived ? "outline" : "danger"}
      disabled={pending}
      onClick={() => {
        if (!archived && !confirm("Archive this product? It will be hidden from billing and the public page. Old bills are kept.")) return;
        start(() => setArchived(id, !archived));
      }}
    >
      {archived ? "Restore product" : "Archive"}
    </Button>
  );
}

export function DeleteProduct({ id, name, billLines }: { id: string; name: string; billLines: number }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="danger"
      className="mt-3"
      disabled={pending}
      onClick={() => {
        const msg =
          billLines > 0
            ? `Delete ${name}? It is on ${billLines} old bill line(s); those bills keep its name and price. Its stock history and special prices are removed. This can't be undone.`
            : `Delete ${name}? Its stock history and special prices are removed. This can't be undone.`;
        if (confirm(msg)) start(() => deleteProduct(id));
      }}
    >
      {pending ? "Deleting…" : `Delete ${name}`}
    </Button>
  );
}
