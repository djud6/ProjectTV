"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import type { SearchHit } from "./query";

/** Search field with suggestions from /api/search. For the header (Workstream B) and /search. */
export function SearchBox({ defaultValue = "" }: { defaultValue?: string }) {
  const id = useId();
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { hits: SearchHit[] }) => {
          setHits(d.hits);
          setActive(-1);
        })
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, hits.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Escape") {
      setHits([]);
    } else if (e.key === "Enter" && active >= 0 && hits[active]) {
      e.preventDefault();
      router.push(hits[active].href);
    }
  }

  return (
    <form action="/search" role="search" className="relative">
      <label htmlFor={id} className="sr-only">
        Search shows, episodes and discussions
      </label>
      <input
        id={id}
        name="q"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Search"
        autoComplete="off"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        className="w-full rounded-md border px-3 py-2 focus-visible:ring-2"
      />
      {hits.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-10 mt-1 w-full rounded-md border bg-white shadow dark:bg-black">
          {hits.map((h, i) => (
            <li key={`${h.kind}-${h.href}`} id={`${id}-${i}`} role="option" aria-selected={i === active}>
              <a href={h.href} className={`block px-3 py-2 ${i === active ? "bg-black/10 dark:bg-white/10" : ""}`}>
                {h.label}
                {h.kind === "episode" && <span className="ml-2 text-sm opacity-60">{h.showTitle}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
