"use client";

import { type ReactNode, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface LabeledCheckboxProps {
  label: ReactNode;
  checked: boolean | "indeterminate";
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function LabeledCheckbox({ label, checked, onChange, disabled, className }: LabeledCheckboxProps) {
  const id = useId();

  return (
    <div className={cn("flex min-h-8 items-center gap-2.5", className)}>
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next === true)} />
      <label htmlFor={id} className={cn("text-sm select-none", disabled ? "opacity-50" : "cursor-pointer")}>
        {label}
      </label>
    </div>
  );
}
