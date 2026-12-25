import type { ComponentProps, ReactNode } from "react";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface InputButtonProps extends Omit<ComponentProps<"button">, "value" | "children"> {
  /** What stands before and after the text, for example an icon. */
  before?: ReactNode;
  after?: ReactNode;
  /** The chosen value as text. */
  text: string | null | undefined;
  placeholder?: string;
}

/** A button that looks like a text field and opens a window with choices. */
export function InputButton({ before, after, text, placeholder, className, ...props }: InputButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        inputClass,
        "flex items-center gap-1.5 text-left data-[state=open]:border-ring data-[state=open]:ring-[3px] data-[state=open]:ring-ring/25",
        className,
      )}
      {...props}
    >
      {before}
      <span className={cn("min-w-0 flex-1 truncate", !text && !before && "text-muted-foreground/75")}>
        {text || placeholder}
      </span>
      {after}
    </button>
  );
}
