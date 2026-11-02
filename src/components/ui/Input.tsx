"use client";

import { useId, type ComponentProps } from "react";

export type InputProps = ComponentProps<"input"> & { label: string; error?: string };

export function Input({ label, error, id, className = "", "aria-describedby": describedBy, ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <div className="ui-field">
    <label htmlFor={fieldId}>{label}</label>
    <input {...props} id={fieldId} className={`ui-control ${className}`} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={[describedBy, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined} />
    {error && <p id={`${fieldId}-error`} className="ui-error">{error}</p>}
  </div>;
}
