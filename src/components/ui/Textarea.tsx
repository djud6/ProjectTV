"use client";

import { useId, type ComponentProps } from "react";

export type TextareaProps = ComponentProps<"textarea"> & { label: string; error?: string };

export function Textarea({ label, error, id, className = "", "aria-describedby": describedBy, ...props }: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <div className="ui-field">
    <label htmlFor={fieldId}>{label}</label>
    <textarea {...props} id={fieldId} className={`ui-control ${className}`} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={[describedBy, error && `${fieldId}-error`].filter(Boolean).join(" ") || undefined} />
    {error && <p id={`${fieldId}-error`} className="ui-error">{error}</p>}
  </div>;
}
