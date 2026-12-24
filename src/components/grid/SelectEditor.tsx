"use client";

import type { CustomCellEditorProps } from "ag-grid-react";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Command, CommandItem, CommandList } from "@/components/ui/command";
import type { GridRowRef } from "./AgGrid";

interface SelectEditorProps extends CustomCellEditorProps<GridRowRef, string> {
  options: { value: string; label: string }[];
}

/** A list of choices that opens over the cell. One click or Enter saves the choice. */
export function SelectEditor({ value, options, onValueChange, stopEditing }: SelectEditorProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.focus();
  }, []);

  const pick = (picked: string) => {
    onValueChange(picked);
    stopEditing();
  };

  return (
    <Command
      ref={listRef}
      defaultValue={value ?? undefined}
      loop
      className="min-w-40 rounded-xl border bg-popover text-popover-foreground shadow-lg"
    >
      <CommandList>
        {options.map((option) => (
          <CommandItem key={option.value} value={option.value} onSelect={() => pick(option.value)}>
            <span className="min-w-0 flex-1">{option.label}</span>
            {option.value === value && <Check className="size-4 shrink-0 text-brand" />}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}
