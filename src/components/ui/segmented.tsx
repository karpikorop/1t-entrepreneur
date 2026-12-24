"use client";

import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";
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
function Segmented<Value extends string>({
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
    <ToggleGroup.Root
      type="single"
      id={id}
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option) {
          onChange(option.value);
        }
      }}
      className={cn(
        "scrollbar-none inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-secondary p-0.5",
        size === "sm" ? "h-9 md:h-8" : "h-10 md:h-9",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className={cn(
            "flex h-full shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs dark:data-[state=on]:bg-white/12",
            size === "sm" && "px-2.5 text-[0.8125rem]",
            fullWidth && "flex-1",
          )}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export { Segmented };
