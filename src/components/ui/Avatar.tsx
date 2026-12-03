import type { ComponentProps } from "react";

export type AvatarProps = Omit<ComponentProps<"span">, "children"> & { name: string };

export function Avatar({ name, className = "", ...props }: AvatarProps) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase() || "?";
  return <span role="img" aria-label={name || "Anonymous viewer"} className={`ui-avatar ${className}`} {...props}>{initials}</span>;
}
