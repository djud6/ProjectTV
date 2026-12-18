import type { ReactNode } from "react";

export default function PolicyLayout({ children }: { children: ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl space-y-6 px-4 py-8 leading-relaxed [&_a]:underline [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold">
      <p className="rounded-lg border border-accent bg-surface p-4 font-medium text-accent">
        Draft: placeholder text pending founder review
      </p>
      {children}
    </article>
  );
}
