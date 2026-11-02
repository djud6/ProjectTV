"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";

export type ToastProps = { message: ReactNode; tone?: "info" | "error"; onDismiss?: () => void };

export function Toast({ message, tone = "info", onDismiss }: ToastProps) {
  return <div className="ui-toast">
    <div role={tone === "error" ? "alert" : "status"} aria-atomic="true">{message}</div>
    {onDismiss && <Button variant="secondary" onClick={onDismiss} aria-label="Dismiss notification">Dismiss</Button>}
  </div>;
}
