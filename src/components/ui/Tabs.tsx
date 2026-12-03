"use client";

import { useId, useRef, useState, type ReactNode } from "react";

export type TabsProps = {
  label: string;
  items: { value: string; label: string; content: ReactNode }[];
  defaultValue?: string;
};

export function Tabs({ label, items, defaultValue }: TabsProps) {
  const id = useId();
  const [value, setValue] = useState(defaultValue ?? items[0]?.value);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const active = items.some(item => item.value === value) ? value : items[0]?.value;
  return <div>
    <div role="tablist" aria-label={label} className="ui-tabs">
      {items.map((item, index) => <button key={item.value} ref={node => { refs.current[index] = node; }} type="button" role="tab" id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={item.value === active} tabIndex={item.value === active ? 0 : -1} onClick={() => setValue(item.value)} onKeyDown={event => {
        let next: number;
        if (event.key === "ArrowRight") next = (index + 1) % items.length;
        else if (event.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = items.length - 1;
        else return;
        event.preventDefault();
        setValue(items[next].value);
        refs.current[next]?.focus();
      }}>{item.label}</button>)}
    </div>
    {items.map((item, index) => <div key={item.value} role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} hidden={item.value !== active} tabIndex={0}>{item.content}</div>)}
  </div>;
}
