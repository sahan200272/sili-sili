"use client";
import { useActionState, useTransition } from "react";
import { correctStock, setArchived, type ProductState } from "../actions";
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
