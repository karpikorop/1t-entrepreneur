"use client";

import type { ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

interface SegmentedProps<Value extends string> {
  value: Value;
  onChange: (value: Value) => void;
  options: { value: Value; label: ReactNode }[];
  label?: string;
  id?: string;
  size?: "default" | "sm";
  /** The buttons share the whole width. */
  fullWidth?: boolean;
  className?: string;
}

/** A row of buttons where exactly one is chosen. */
export function Segmented<Value extends string>({
  value,
  onChange,
  options,
  label,
  id,
  size = "default",
  fullWidth = false,
  className,
}: SegmentedProps<Value>) {
  return (
    <ToggleGroup
      type="single"
      id={id}
      aria-label={label}
      size={size}
      spacing={0.5}
      value={value}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) {
          onChange(option.value);
        }
      }}
      className={cn(
        "scrollbar-none max-w-full overflow-x-auto rounded-lg bg-secondary p-0.5",
        size === "sm" ? "h-9 md:h-8" : "h-10 md:h-9",
        fullWidth && "w-full",
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className={cn("h-full min-w-auto", size === "sm" && "px-2.5", fullWidth && "flex-1")}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
