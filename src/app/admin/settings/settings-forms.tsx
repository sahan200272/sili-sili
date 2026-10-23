"use client";
import { useActionState, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import {
  addCategory,
  changePassword,
  deleteCategory,
  moveCategory,
  renameCategory,
  type SettingsState,
} from "./actions";
import { Field, Input, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function PasswordForm() {
  const [state, action] = useActionState<SettingsState, FormData>(changePassword, {});
  return (
    <form key={state.key} action={action} className="space-y-3">
      <Field label="Current password">
        <Input name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" hint="At least 8 characters.">
        <Input name="next" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="New password again">
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      {state.error && <Notice>{state.error}</Notice>}
      {state.ok && <Notice tone="ok">{state.ok}</Notice>}
      <SubmitButton variant="outline">Change password</SubmitButton>
    </form>
  );
}

export function Categories({ list }: { list: { id: string; name: string; count: number }[] }) {
  const [state, action] = useActionState<SettingsState, FormData>(addCategory, {});
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="space-y-4">
      {list.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((c, i) => (
            <li key={c.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.name}</span>
                <span className="block text-sm text-muted">
                  {c.count} {c.count === 1 ? "product" : "products"}
                </span>
              </span>
              <IconBtn label={`Move ${c.name} up`} disabled={pending || i === 0} onClick={() => start(() => moveCategory(c.id, -1))}>
                <ArrowUp className="size-4" />
              </IconBtn>
              <IconBtn
                label={`Move ${c.name} down`}
                disabled={pending || i === list.length - 1}
                onClick={() => start(() => moveCategory(c.id, 1))}
              >
                <ArrowDown className="size-4" />
              </IconBtn>
              <IconBtn
                label={`Rename ${c.name}`}
                disabled={pending}
                onClick={() => {
                  const n = prompt("New name", c.name);
                  if (n && n !== c.name) start(async () => setError((await renameCategory(c.id, n)).error));
                }}
              >
                <Pencil className="size-4" />
              </IconBtn>
              <IconBtn
                label={`Delete ${c.name}`}
                disabled={pending}
                onClick={() =>
                  confirm(`Delete ${c.name}? Its ${c.count} products will have no category.`) && start(() => deleteCategory(c.id))
                }
              >
                <Trash2 className="size-4" />
              </IconBtn>
            </li>
          ))}
        </ul>
      )}
      {error && <Notice>{error}</Notice>}
      <p className="text-sm text-muted">The order here is the order on the public page.</p>
      <form key={state.key} action={action} className="flex gap-2">
        <Input name="name" placeholder="New category" aria-label="New category name" />
        <SubmitButton variant="outline" pendingText="Adding…">
          Add
        </SubmitButton>
      </form>
      {state.error && <Notice>{state.error}</Notice>}
    </div>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}
