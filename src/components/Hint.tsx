"use client";

import type { ComponentProps, ReactElement, ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface HintProps {
  label: ReactNode;
  /** Shows only the children. */
  disabled?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  onOpenChange?: ComponentProps<typeof Tooltip>["onOpenChange"];
  children: ReactElement;
}

/** A short text over its child. The child has to accept a ref and the props of an element. */
export function Hint({ label, disabled, side, onOpenChange, children }: HintProps) {
  return (
    <Tooltip disabled={disabled} onOpenChange={onOpenChange}>
      <TooltipTrigger render={children} />
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
