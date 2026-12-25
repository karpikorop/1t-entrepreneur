import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

/** Also the look of the other controls that stand in a form like a field. The text is 16px on phones, so iOS does not zoom in. */
const inputClass = cn(
  "h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base shadow-xs transition-[border-color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/75 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground md:h-9 md:text-sm dark:bg-white/4 [&[readonly]]:bg-muted",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25",
  "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40"
)

function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(inputClass, className)}
      {...props}
    />
  )
}

export { Input, inputClass }
