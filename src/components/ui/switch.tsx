"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center rounded-full border border-transparent transition-colors outline-none after:absolute after:-inset-2 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-[size=default]:h-5.5 data-[size=default]:w-9.5 data-[size=sm]:h-3.5 data-[size=sm]:w-6 data-checked:bg-brand data-unchecked:bg-input",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block rounded-full bg-white shadow-sm ring-0 transition-transform group-data-[size=default]/switch:size-4.5 group-data-[size=sm]/switch:size-3 data-checked:translate-x-[calc(100%-1px)] data-unchecked:translate-x-px"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
