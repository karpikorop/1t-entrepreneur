"use client";

import { type ReactNode, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface LabeledCheckboxProps {
  label: ReactNode;
  checked: boolean;
  /** Shows a dash: only a part of what this checkbox covers is chosen. */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function LabeledCheckbox({
  label,
  checked,
  indeterminate,
  onChange,
  disabled,
  className,
}: LabeledCheckboxProps) {
  const id = useId();

  return (
    <div className={cn("flex min-h-8 items-center gap-2.5", className)}>
      <Checkbox
        id={id}
        checked={checked}
        indeterminate={indeterminate}
        disabled={disabled}
        onCheckedChange={(next) => onChange(next)}
      />
      <label htmlFor={id} className={cn("text-sm select-none", disabled ? "opacity-50" : "cursor-pointer")}>
        {label}
      </label>
    </div>
  );
}
