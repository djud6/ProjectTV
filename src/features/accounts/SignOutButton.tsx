import { signOut } from "./auth-actions";

/** For the account menu (Workstream B's header). A form, so it works without client JS. */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={className ?? "underline focus-visible:ring-2"}>
        Sign out
      </button>
    </form>
  );
}
