"use client";
import { useActionState } from "react";
import { setupOwner, type AuthState } from "../actions";
import { Field, Input, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function SetupForm() {
  const [state, action] = useActionState<AuthState, FormData>(setupOwner, {});
  return (
    <form key={state.key} action={action} className="space-y-4">
      {state.error && <Notice>{state.error}</Notice>}
      <Field label="Your name">
        <Input name="name" defaultValue={state.values?.name} autoComplete="name" required />
      </Field>
      <Field label="Username" hint="Used to log in. Lowercase, no spaces.">
        <Input name="username" defaultValue={state.values?.username} autoComplete="username" autoCapitalize="none" required />
      </Field>
      <Field label="Password" hint="At least 8 characters.">
        <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Type the password again">
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="w-full" pendingText="Creating…">
        Create account
      </SubmitButton>
    </form>
  );
}
