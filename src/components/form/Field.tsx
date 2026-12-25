"use client";

import { type ReactNode, useId } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface FieldProps {
  label?: ReactNode;
  description?: ReactNode;
  /** The text of the error under the control. */
  error?: string | null;
  /** Shows an asterisk after the label. */
  required?: boolean;
  className?: string;
  labelClassName?: string;
}

/** What the control takes from its field, so a screen reader reads the label, the hint and the error with it. */
export interface ControlProps {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  "aria-required": true | undefined;
}

/** A label, a control, and the hint or the error of the control. */
export function Field({
  label,
  description,
  error,
  required,
  className,
  labelClassName,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const hintId = `${id}-hint`;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {label && (
        <Label htmlFor={id} className={labelClassName}>
          {label}
          {required && <span className="text-brand">*</span>}
        </Label>
      )}
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error || description ? hintId : undefined,
        "aria-required": required ? true : undefined,
      })}
      {(error || description) && (
        <p id={hintId} className={cn("text-xs text-pretty", error ? "text-destructive" : "text-muted-foreground")}>
          {error || description}
        </p>
      )}
    </div>
  );
}
