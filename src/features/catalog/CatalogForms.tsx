"use client";

import { useState, useTransition } from "react";
import { approveCreator, saveCatalog } from "./admin-actions";

export function CatalogForms({ admin }: { admin: boolean }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return <div className="space-y-6">
    <form className="space-y-3" onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      let value: unknown;
      try { value = JSON.parse(String(data.get("record"))); } catch { setMessage("Invalid JSON."); return; }
      startTransition(async () => setMessage(await saveCatalog(value)));
    }}>
      <h2 className="text-xl">Create or edit a catalog record</h2>
      <p>Use the JSON shape in docs/catalog-import.md. Include an existing id to edit; omit it to create. Source attribution is required. Omit an episode title to preserve it.</p>
      <label className="block">Catalog record JSON<textarea name="record" required rows={12} className="block w-full rounded border p-2 font-mono" /></label>
      <button disabled={pending} className="rounded border px-3 py-2">Save catalog record</button>
    </form>
    {admin && <form onSubmit={e => {
      e.preventDefault();
      const userId = String(new FormData(e.currentTarget).get("userId"));
      startTransition(async () => setMessage(await approveCreator({ userId })));
    }}>
      <h2 className="text-xl">Approve a creator</h2>
      <label>User UUID <input name="userId" required className="rounded border p-2" /></label>{" "}
      <button disabled={pending} className="rounded border px-3 py-2">Approve creator</button>
    </form>}
    <p role="status">{pending ? "Saving…" : message}</p>
  </div>;
}
