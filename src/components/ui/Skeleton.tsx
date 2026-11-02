import type { ComponentProps } from "react";

export function Skeleton({ className = "", ...props }: Omit<ComponentProps<"div">, "children">) {
  return <div {...props} aria-hidden="true" className={`ui-skeleton ${className}`} />;
}
