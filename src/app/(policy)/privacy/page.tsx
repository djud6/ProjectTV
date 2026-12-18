import Link from "next/link";

export const metadata = { title: "Privacy · SceneTalk" };

export default function Page() {
  return (
    <>
      <h1 className="text-3xl font-bold">Privacy</h1>
      <section>
        <h2>Viewing progress</h2>
        <p>Your saved progress is private. SceneLock uses it to filter discussions. Accepting a first-watch room position changes what you can read in that room without updating your saved progress.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>Visit <Link href="/settings">Settings</Link> to download your data or delete your account.</p>
      </section>
    </>
  );
}
