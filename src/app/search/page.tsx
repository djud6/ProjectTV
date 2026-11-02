import type { Metadata } from "next";
import Link from "next/link";
import { search } from "@/features/search/search";
import { searchQuery } from "@/features/search/query";
import { SearchBox } from "@/features/search/SearchBox";

// Never echo the query into the title: a shared /search?q= link could carry a spoiler.
export const metadata: Metadata = { title: "Search · SceneTalk", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const raw = (await searchParams).q ?? "";
  const parsed = searchQuery.safeParse(raw);
  const hits = parsed.success ? await search(parsed.data, { includeComments: true, limit: 20 }) : [];

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Search</h1>
      <SearchBox defaultValue={raw} />
      {parsed.success && hits.length === 0 && <p className="opacity-70">Nothing you can see matches that yet.</p>}
      {hits.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {hits.map((h) => (
            <li key={`${h.kind}-${h.href}`} className="p-3">
              <Link href={h.href} className="hover:underline">
                <span className="mr-2 text-xs uppercase opacity-60">{h.kind}</span>
                {h.label}
              </Link>
              {h.kind === "episode" && <span className="ml-2 text-sm opacity-60">{h.showTitle}</span>}
              {h.kind === "comment" && <p className="text-sm opacity-60">{h.context}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
