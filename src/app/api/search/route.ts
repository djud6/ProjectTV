// Autocomplete: shows, episode codes and only the titles this viewer has reached. Never comment
// text, so a suggestion list can't surface someone's post out of context.
import { NextResponse, type NextRequest } from "next/server";
import { search } from "@/features/search/search";
import { searchQuery } from "@/features/search/query";

export async function GET(request: NextRequest) {
  const parsed = searchQuery.safeParse(request.nextUrl.searchParams.get("q") ?? "");
  if (!parsed.success) return NextResponse.json({ hits: [] });
  const hits = await search(parsed.data, { includeComments: false, limit: 8 });
  // Results depend on the viewer's progress: never let a shared cache serve them to someone else.
  return NextResponse.json({ hits }, { headers: { "Cache-Control": "private, no-store" } });
}
