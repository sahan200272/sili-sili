"use client";
import { useState, useTransition } from "react";
import { voidSale } from "../actions";
import { Button, Notice } from "@/components/ui";

export function VoidButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="space-y-2">
      <Button
        variant="danger"
        className="w-full"
        disabled={pending}
        onClick={() => {
          if (!confirm("Cancel this bill? Stock is put back and any credit on it is removed. The bill stays in the list, marked cancelled.")) return;
          start(async () => setError((await voidSale(id)).error));
        }}
      >
        {pending ? "Cancelling…" : "Cancel bill"}
      </Button>
      <p className="text-sm text-muted">Use this only for a bill made by mistake.</p>
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
