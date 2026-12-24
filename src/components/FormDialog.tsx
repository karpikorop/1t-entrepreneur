"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFocusReturn } from "@/lib/use-focus-return";
import { cn } from "@/lib/utils";

const FIELDS = "input, textarea, select, [role=combobox], [role=checkbox]";

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: "md" | "lg";
  children: ReactNode;
}

/** A window with a title and its content. The content scrolls, the title stays in place. */
export function FormDialog({ open, onClose, title, size = "md", children }: FormDialogProps) {
  const t = useTranslations("frame");
  const bodyRef = useRef<HTMLDivElement>(null);
  const { rememberFocus, returnFocus } = useFocusReturn();

  /** Without it the focus goes to the close button, and Enter closes the window. */
  const focusFirstField = (event: Event) => {
    event.preventDefault();
    rememberFocus();

    const fields = bodyRef.current?.querySelectorAll<HTMLElement>(FIELDS) ?? [];
    const first = [...fields].find((field) => !field.matches(":disabled"));
    (first ?? bodyRef.current)?.focus();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        onOpenAutoFocus={focusFirstField}
        onCloseAutoFocus={returnFocus}
        className={cn(size === "lg" && "sm:max-w-2xl")}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" aria-label={t("close")} className="-mr-2">
              <X />
            </Button>
          </DialogClose>
        </DialogHeader>
        <div
          ref={bodyRef}
          tabIndex={-1}
          className="min-h-0 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none"
        >
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
