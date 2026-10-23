"use client";
import { useMemo, useState, useTransition } from "react";
import { Search, UserPlus } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { Button, Field, Input, ModeTag, Notice, inputClass } from "@/components/ui";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/cn";
import { quickAddCustomer } from "../customers/actions";
import type { BillCustomer } from "./types";

export function CustomerPicker({
  open,
  onClose,
  customers,
  onPick,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  customers: BillCustomer[];
  onPick: (c: BillCustomer | null) => void;
  onAdded: (c: BillCustomer) => void;
}) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", type: "retail" as "retail" | "wholesale" });
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return customers;
    const digits = s.replace(/\D/g, "");
    return customers.filter(
      (c) => c.name.toLowerCase().includes(s) || (digits.length >= 3 && c.phone?.includes(digits)),
    );
  }, [customers, q]);

  const close = () => {
    setQ("");
    setAdding(false);
    setError(undefined);
    onClose();
  };

  const save = () =>
    start(async () => {
      const r = await quickAddCustomer(form);
      if (r.error || !r.customer) return setError(r.error ?? "Couldn't add the customer.");
      onAdded(r.customer);
      setForm({ name: "", phone: "", type: "retail" });
      close();
    });

  return (
    <Sheet open={open} onClose={close} title={adding ? "New customer" : "Choose customer"}>
      {adding ? (
        <div className="space-y-4">
          {error && <Notice>{error}</Notice>}
          <Field label="Name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          </Field>
          <Field label="Phone" hint="Optional">
            <Input value={form.phone} inputMode="tel" onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Usually buys</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["retail", "wholesale"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={form.type === t}
                  onClick={() => setForm({ ...form, type: t })}
                  className={cn(
                    "min-h-11 rounded-field border font-semibold",
                    form.type === t
                      ? t === "retail"
                        ? "border-retail bg-retail-soft text-retail-deep"
                        : "border-whole bg-whole-soft text-whole-deep"
                      : "border-line-strong",
                  )}
                >
                  {t === "retail" ? "Retail" : "Wholesale"}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setAdding(false)} className="flex-1">
              Back
            </Button>
            <Button onClick={save} disabled={pending || !form.name.trim()} className="flex-1">
              {pending ? "Adding…" : "Add and use"}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name or phone"
              aria-label="Search customers"
              className={cn(inputClass, "pl-10")}
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => {
                onPick(null);
                close();
              }}
            >
              Walk-in customer
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setForm((f) => ({ ...f, name: q.trim() && !/\d{3}/.test(q) ? q.trim() : "" }));
                setAdding(true);
              }}
            >
              <UserPlus className="size-5" aria-hidden /> New
            </Button>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {list.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(c);
                    close();
                  }}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-paper"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{c.name}</span>
                    <span className="flex items-center gap-2 text-sm text-muted">
                      <ModeTag mode={c.type} />
                      {c.phone}
                    </span>
                  </span>
                  {c.balance !== 0 && (
                    <span className={cn("num shrink-0 text-sm font-semibold", c.balance > 0 ? "text-bad" : "text-ok")}>
                      {c.balance > 0 ? "Owes " : "Advance "}
                      {formatMoney(Math.abs(c.balance))}
                    </span>
                  )}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="py-6 text-center text-muted">No customer found. Add them as new.</li>}
          </ul>
        </>
      )}
    </Sheet>
  );
}
