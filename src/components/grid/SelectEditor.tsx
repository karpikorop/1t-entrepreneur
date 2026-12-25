"use client";

import type { CustomCellEditorProps } from "ag-grid-react";
import { useEffect, useRef } from "react";
import { OptionItems } from "@/components/form/OptionItems";
import { Command, CommandList } from "@/components/ui/command";
import type { Option } from "@/lib/options";
import type { GridRowRef } from "./AgGrid";

interface SelectEditorProps extends CustomCellEditorProps<GridRowRef, string> {
  options: Option[];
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
        <OptionItems options={options} value={value} onPick={pick} />
      </CommandList>
    </Command>
  );
}
