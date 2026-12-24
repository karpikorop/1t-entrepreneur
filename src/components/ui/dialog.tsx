"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "radix-ui";
import { type ComponentProps, createContext, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** `true` for everything inside a dialog. */
export const InDialogContext = createContext(false);

const overlayClass =
  "fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 print:hidden";

/** A sheet from the bottom edge on phones, a centered window on wider screens. */
const windowClass =
  "fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] w-full flex-col rounded-t-2xl border bg-popover text-popover-foreground shadow-2xl outline-none duration-200 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[calc(100dvh-4rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-[state=closed]:fade-out-0 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:zoom-out-97 sm:data-[state=open]:fade-in-0 sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-97 print:hidden";

/** A click on a notification is outside the window, but it must not close the window. */
function keepOpenForToasts(event: Event) {
  if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) {
    event.preventDefault();
  }
}

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: "md" | "lg";
  children: ReactNode;
}

/** A window with a title and its content. The content scrolls, the title stays in place. */
function FormDialog({ open, onClose, title, size = "md", children }: FormDialogProps) {
  const t = useTranslations("frame");

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className={overlayClass} />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={keepOpenForToasts}
          className={cn(windowClass, size === "lg" ? "sm:max-w-2xl" : "sm:max-w-md")}
        >
          <header className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
            <DialogPrimitive.Title className="min-w-0 text-base font-semibold tracking-tight">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label={t("close")} className="-mr-2">
                <X />
              </Button>
            </DialogPrimitive.Close>
          </header>
          <InDialogContext value={true}>
            <div className="min-h-0 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {children}
            </div>
          </InDialogContext>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** The buttons at the end of a form in a dialog. */
function DialogActions({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex justify-end gap-2 max-sm:*:flex-1", className)} {...props} />;
}

export { DialogActions, FormDialog, keepOpenForToasts, overlayClass, windowClass };
