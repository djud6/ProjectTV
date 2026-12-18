import type { ComponentProps } from "react";

export type AvatarProps = Omit<ComponentProps<"span">, "children"> & { name: string; /** Image URL; initials are shown when absent. */ src?: string | null };

export function Avatar({ name, src, className = "", ...props }: AvatarProps) {
  // Plain <img>: avatars come from Supabase Storage, whose host differs per environment.
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <span className={`ui-avatar overflow-hidden ${className}`} {...props}><img src={src} alt={name || "Anonymous viewer"} className="h-full w-full object-cover" /></span>;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase() || "?";
  return <span role="img" aria-label={name || "Anonymous viewer"} className={`ui-avatar ${className}`} {...props}>{initials}</span>;
}
