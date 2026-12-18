"use client";

import { useActionState } from "react";
import { Button, Input, Textarea } from "@/components/ui";
import { updateProfile } from "./profile-actions";
import type { ProfileState } from "./profile-schema";

export function ProfileSettingsForm({ displayName, bio, isPrivate, hasAvatar }: {
  displayName: string; bio: string; isPrivate: boolean; hasAvatar: boolean;
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateProfile, {});
  return <form action={action} className="space-y-4">
    <fieldset disabled={pending} className="space-y-4">
      <legend className="sr-only">Profile details</legend>
      <Input label="Display name" name="displayName" maxLength={60} defaultValue={displayName} autoComplete="nickname" />
      <Textarea label="Bio" name="bio" maxLength={500} rows={4} defaultValue={bio} aria-describedby="bio-help" />
      <p id="bio-help" className="text-sm">Anyone can see this, including people who haven&apos;t started a show, so keep it spoiler-free.</p>
      <div className="ui-field">
        <label htmlFor="avatar">Profile picture</label>
        <input id="avatar" name="avatar" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="avatar-help" />
        <p id="avatar-help" className="text-sm">PNG, JPEG or WebP, up to 2 MB.</p>
      </div>
      {hasAvatar && <label className="flex items-center gap-2"><input type="checkbox" name="removeAvatar" /> Remove my current picture</label>}
      <label className="flex items-start gap-2">
        <input type="checkbox" name="isPrivate" defaultChecked={isPrivate} className="mt-1" />
        <span>Private profile <span className="block text-sm">Only people you approve as followers see your favourites and recent comments.</span></span>
      </label>
      <Button type="submit">{pending ? "Saving…" : "Save profile"}</Button>
      <p role="status" aria-live="polite">{state.error ? <span className="ui-error">{state.error}</span> : state.saved ? "Profile saved." : null}</p>
    </fieldset>
  </form>;
}
