"use client";

import { createContext, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** `true` inside a block that is not printed. */
export const ScreenOnlyContext = createContext(false);

/** A part of a page that stays off paper, for example because a sheet of its own is printed instead. */
export function ScreenOnly({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <ScreenOnlyContext value={true}>
      <div className={cn("print:hidden", className)}>{children}</div>
    </ScreenOnlyContext>
  );
}
