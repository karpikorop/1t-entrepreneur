import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The look shared by every control the user fills in. The text is 16px on phones, so iOS does not zoom in. */
const controlClass =
  "w-full min-w-0 rounded-md border border-input bg-card text-base shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/75 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground [&[readonly]]:bg-muted aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:bg-white/4";

function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(controlClass, "h-10 px-3 md:h-9", className)} {...props} />;
}

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClass, "field-sizing-content min-h-10 resize-none px-3 py-2 md:min-h-9", className)}
      {...props}
    />
  );
}

export { controlClass, Input, Textarea };
