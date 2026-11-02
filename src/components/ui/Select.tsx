"use client";

import { useId, type ComponentProps } from "react";

export type SelectProps = ComponentProps<"select"> & { label: string; error?: string };

export function Select({ label, error, id, className = "", "aria-describedby": describedBy, children, ...props }: SelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <div className="ui-field">
    <label htmlFor={fieldId}>{label}</label>
    <select {...props} id={fieldId} className={`ui-control ${className}`} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={[describedBy, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined}>{children}</select>
    {error && <p id={`${fieldId}-error`} className="ui-error">{error}</p>}
  </div>;
}
