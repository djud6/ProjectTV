import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export async function Header() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const signedIn = !error && Boolean(user);
  return <header className="site-header">
    <div className="shell header-inner">
      <Link href="/" className="logo" aria-label="SceneTalk home">SceneTalk<span aria-hidden="true"> ✳</span></Link>
      <nav aria-label="Main navigation" className="main-nav">
        <Link href="/shows">Shows</Link>
        <Link href="/events">Events</Link>
        <Link href="/profile">Profile</Link>
      </nav>
      <nav aria-label="Account" className="account-nav">
        <Link href={signedIn ? "/profile" : "/sign-in"}>{signedIn ? "My account" : "Sign in"}</Link>
      </nav>
    </div>
  </header>;
}
