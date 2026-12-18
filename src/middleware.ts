// Refreshes the Supabase session cookie on every request and holds signed-in users at onboarding
// until it's complete. Other route protection lives in each feature.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  // Signed-in accounts must finish onboarding (which includes the minimum-age check) before using
  // the app. Auth, onboarding itself, API routes and the policy pages stay reachable.
  if (user && !onboardingExempt(request.nextUrl.pathname)) {
    const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", user.id).maybeSingle();
    if (profile && !profile.onboarded_at) {
      const url = request.nextUrl.clone();
      url.pathname = "/onboarding";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  return response;
}

const exemptPrefixes = ["/onboarding", "/auth", "/sign-in", "/sign-up", "/api", "/terms", "/privacy", "/guidelines", "/contact"];

export function onboardingExempt(pathname: string) {
  return exemptPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
