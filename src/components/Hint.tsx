"use client";

import { type ReactNode, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface HintProps {
  label: ReactNode;
  /** Shows only the children. */
  disabled?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  children: ReactNode;
}

/** A short text over its child. The child has to accept a ref and the props of an element. */
export function Hint({ label, disabled = false, side = "top", children }: HintProps) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open && !disabled} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
