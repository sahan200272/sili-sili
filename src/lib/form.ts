/**
 * React 19 clears a <form action> after every submit. To keep what the user typed
 * when there's an error, actions return the submitted values and a fresh `key`,
 * and the form remounts with those values as its defaults.
 */
export type FormEcho = { values?: Record<string, string>; key?: number };

export function echo(form: FormData, omit: string[] = []): Required<FormEcho> {
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !omit.includes(k)) values[k] = v;
  return { values, key: Date.now() };
}
