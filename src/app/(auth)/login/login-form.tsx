"use client";
import { useActionState } from "react";
import { login, type AuthState } from "../actions";
import { Field, Input, Notice } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function LoginForm() {
  const [state, action] = useActionState<AuthState, FormData>(login, {});
  return (
    <form key={state.key} action={action} className="space-y-4">
      {state.error && <Notice>{state.error}</Notice>}
      <Field label="Username">
        <Input name="username" defaultValue={state.values?.username} autoComplete="username" autoCapitalize="none" required />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
    </form>
  );
}
