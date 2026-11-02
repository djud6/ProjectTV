import { signInWithProvider } from "./auth-actions";
import { enabledProviders, type OAuthProvider } from "./auth-schema";

const labels: Record<OAuthProvider, string> = {
  google: "Continue with Google",
  apple: "Continue with Apple",
  discord: "Continue with Discord",
};

export function ProviderButtons({ next }: { next?: string }) {
  const providers = enabledProviders();
  if (providers.length === 0) return null;

  return (
    <div className="space-y-2">
      {providers.map((p) => (
        <form key={p} action={signInWithProvider}>
          <input type="hidden" name="provider" value={p} />
          {next && <input type="hidden" name="next" value={next} />}
          <button type="submit" className="w-full rounded-md border px-3 py-2 focus-visible:ring-2">
            {labels[p]}
          </button>
        </form>
      ))}
      <p className="text-center text-sm opacity-70">or</p>
    </div>
  );
}
