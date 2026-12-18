"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeOnboarding } from "./onboarding-actions";
import { minimumAge, type OnboardingShow } from "./onboarding-schema";
import type { SetProgressInput } from "../progress/schema";

export function OnboardingForm({ username, shows, favourites, progress }: {
  username: string; shows: OnboardingShow[]; favourites: string[]; progress: SetProgressInput[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(favourites);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const field = "block w-full rounded border p-2";
  return <form className="space-y-6" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      setError("");
      const result = await completeOnboarding({
        username: String(data.get("username") ?? ""),
        birthDate: String(data.get("birthDate") ?? ""),
        confirmed: data.get("confirmed") === "on",
        shows: selected.map((showId) => ({
          showId,
          editionId: String(data.get(`${showId}-edition`) ?? "") || null,
          episode: Number(data.get(`${showId}-episode`) ?? 0),
          positionSeconds: Number(data.get(`${showId}-seconds`) ?? 0),
          episodeCompleted: data.get(`${showId}-completed`) === "on",
        })),
      });
      if (result.error) setError(result.error);
      if (result.complete) { router.replace("/"); router.refresh(); }
    });
  }}>
    <fieldset disabled={pending} className="space-y-6">
      <legend className="sr-only">Your account and viewing progress</legend>
      <label className="block">Username
        <input className={field} name="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]{3,30}" autoComplete="username"
          defaultValue={/^user_[a-f0-9]{25}$/i.test(username) ? "" : username} aria-describedby="username-help" />
      </label>
      <p id="username-help" className="text-sm">3–30 letters, numbers or underscores.</p>
      <label className="block">Date of birth
        <input className={field} name="birthDate" type="date" required autoComplete="bday" aria-describedby="birth-help" />
      </label>
      <p id="birth-help" className="text-sm">You need to be at least {minimumAge}. We use it to check your age and set safer defaults for teens; we don&apos;t store your date of birth.</p>
      <h2 className="text-xl font-semibold">Favourite shows</h2>
      <p className="text-sm">Choose any you like, or skip for now. Progress defaults to not started. Use episode codes to avoid spoilers.</p>
      {shows.length === 0 && <p>No shows are available yet. You can add favourites later.</p>}
      {shows.map((show) => {
        const saved = progress.find((row) => row.showId === show.id);
        return <div key={show.id} className="space-y-3 rounded border p-4">
          <label className="flex items-center gap-3"><input type="checkbox" checked={selected.includes(show.id)} onChange={(event) => {
            setSelected(event.target.checked ? [...selected, show.id] : selected.filter((id) => id !== show.id));
          }} />{show.title}</label>
          {selected.includes(show.id) && <>
            <label className="block">Edition<select className={field} name={`${show.id}-edition`} defaultValue={saved?.editionId ?? show.editions.find((edition) => edition.is_default)?.id ?? ""}>
              <option value="">Unspecified edition</option>
              {show.editions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name}</option>)}
            </select></label>
            <label className="block">Progress<select className={field} name={`${show.id}-episode`} defaultValue={saved?.episode ?? 0}>
              <option value={0}>Not started</option>
              {[...show.episodes].sort((a, b) => a.episode_order - b.episode_order).map((episode) => <option key={episode.episode_order} value={episode.episode_order}>{episode.display_code}</option>)}
            </select></label>
            <label className="block">Position in episode (seconds, optional)<input className={field} type="number" min={0} step={1} name={`${show.id}-seconds`} defaultValue={saved?.positionSeconds ?? 0} /></label>
            <label className="flex items-center gap-3"><input type="checkbox" name={`${show.id}-completed`} defaultChecked={saved?.episodeCompleted ?? false} />I finished the selected episode</label>
          </>}
        </div>;
      })}
      <label className="flex items-start gap-3"><input className="mt-1" type="checkbox" name="confirmed" required />I confirm this is how far I have watched. Save my progress and unlock discussions up to this point.</label>
      {error && <p role="alert">{error}</p>}
      <button className="rounded bg-foreground px-4 py-3 text-background disabled:opacity-50" type="submit">{pending ? "Saving…" : "Confirm and finish setup"}</button>
    </fieldset>
  </form>;
}
