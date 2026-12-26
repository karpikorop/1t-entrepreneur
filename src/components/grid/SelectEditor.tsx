"use client";

import type { CustomCellEditorProps } from "ag-grid-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Option } from "@/lib/options";
import type { GridRowRef } from "./AgGrid";

interface SelectEditorProps extends CustomCellEditorProps<GridRowRef, string> {
  options: Option[];
}

/** An open list of choices in a cell. A choice saves the cell, any other way to close the list does not. */
export function SelectEditor({ value, options, onValueChange, stopEditing, api }: SelectEditorProps) {
  return (
    <Select
      defaultOpen
      value={options.find((option) => option.value === value) ?? null}
      onValueChange={(option) => onValueChange(option?.value)}
      onOpenChange={(_, { reason }) => {
        if (reason === "item-press") {
          stopEditing();
        } else {
          api.stopEditing(true);
        }
      }}
    >
      <SelectTrigger className="h-full rounded-none border-0 shadow-none ring-0! md:h-full">
        <SelectValue />
      </SelectTrigger>
      {/* With this class the grid knows that the list belongs to the cell. */}
      <SelectContent className="ag-custom-component-popup">
        {options.map((option) => (
          <SelectItem key={option.value} value={option}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
