"use client";

import { useActionState } from "react";
import type { AuthFormState } from "./auth-schema";

type Props = {
  action: (prev: AuthFormState, form: FormData) => Promise<AuthFormState>;
  submitLabel: string;
  next?: string;
  passwordAutoComplete: "current-password" | "new-password";
};

export function AuthForm({ action, submitLabel, next, passwordAutoComplete }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {/* Spam trap: hidden from people and assistive tech, but naive bots fill every field. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="space-y-1">
        <label htmlFor="email" className="block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="w-full rounded-md border px-3 py-2 focus-visible:ring-2"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="password" className="block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={passwordAutoComplete}
          minLength={8}
          maxLength={72}
          required
          className="w-full rounded-md border px-3 py-2 focus-visible:ring-2"
        />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state?.message && <p role="status">{state.message}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-black px-3 py-2 text-white focus-visible:ring-2 disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
