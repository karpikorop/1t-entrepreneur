"use client";

import { Popover as PopoverPrimitive } from "radix-ui";
import { type ComponentProps, use } from "react";
import { InDialogContext } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Inside a dialog the popover is modal too, because the dialog blocks scrolling of everything outside it. */
function Popover({ modal, ...props }: ComponentProps<typeof PopoverPrimitive.Root>) {
  const inDialog = use(InDialogContext);
  return <PopoverPrimitive.Root data-slot="popover" modal={modal ?? inDialog} {...props} />;
}

const PopoverTrigger = PopoverPrimitive.Trigger;
const PopoverAnchor = PopoverPrimitive.Anchor;

function PopoverContent({
  className,
  align = "start",
  sideOffset = 6,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={8}
        className={cn(
          "z-50 max-w-[calc(100vw-1rem)] origin-(--radix-popover-content-transform-origin) rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-97 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-97",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
