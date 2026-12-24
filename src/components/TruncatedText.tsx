"use client";

import { useState } from "react";
import { Hint } from "@/components/Hint";
import { cn } from "@/lib/utils";

interface TruncatedTextProps {
  text: string;
  /** Shows over the text instead of the text itself, even when the text fits. */
  hint?: string | null;
  className?: string;
}

/** One line of text. When it does not fit, the pointer shows all of it. */
export function TruncatedText({ text, hint, className }: TruncatedTextProps) {
  const [isCut, setIsCut] = useState(false);

  return (
    <Hint label={hint ?? text} disabled={!hint && !isCut}>
      <span
        className={cn("block truncate", className)}
        onPointerEnter={({ currentTarget }) => setIsCut(currentTarget.scrollWidth > currentTarget.clientWidth)}
      >
        {text}
      </span>
    </Hint>
  );
}
