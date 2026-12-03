"use client";
import { useEffect, useState } from "react";
import { formatInTimeZone, getViewerTimeZone } from "@/lib/time";
export function EventTime({ value }: { value: string }) {
 const [zone, setZone] = useState("UTC");
 useEffect(() => setZone(getViewerTimeZone()), []);
 return <time dateTime={value}>{formatInTimeZone(value, zone)}</time>;
}
