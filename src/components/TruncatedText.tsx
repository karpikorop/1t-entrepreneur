"use client";

import { createContext, use } from "react";
import { Hint } from "@/components/Hint";
import { cn } from "@/lib/utils";

/** `true` where a text has room for more than one line, so nothing is cut. */
export const WholeTextContext = createContext(false);

interface TruncatedTextProps {
  text: string;
  /** Shows over the text instead of the text itself, even when the text fits. */
  hint?: string | null;
  className?: string;
}

/** One line of text. When it does not fit, the pointer shows all of it. */
export function TruncatedText({ text, hint, className }: TruncatedTextProps) {
  const isWhole = use(WholeTextContext);

  if (isWhole) {
    return <span className={className}>{text}</span>;
  }

  return (
    <Hint
      label={hint ?? text}
      onOpenChange={(open, { trigger, cancel }) => {
        const isCut = trigger !== undefined && trigger.scrollWidth > trigger.clientWidth;
        if (open && !hint && !isCut) {
          cancel();
        }
      }}
    >
      <span className={cn("block overflow-hidden whitespace-nowrap", className)}>{text}</span>
    </Hint>
  );
}
