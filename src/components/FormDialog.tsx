"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFocusReturn } from "@/lib/use-focus-return";
import { cn } from "@/lib/utils";

interface FormDialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: "md" | "lg";
  children: ReactNode;
}

/** A window with a title and its content. The content scrolls, the title stays in place. */
export function FormDialog({ open, onClose, title, size = "md", children }: FormDialogProps) {
  const { rememberFocus, returnFocus } = useFocusReturn();

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={rememberFocus}
        onCloseAutoFocus={returnFocus}
        className={cn(size === "lg" && "sm:max-w-2xl")}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The buttons at the end of a form in a window. */
export function FormDialogFooter({ saving }: { saving: boolean }) {
  const t = useTranslations("frame");

  return (
    <DialogFooter>
      <DialogClose asChild>
        <Button variant="outline">{t("cancel")}</Button>
      </DialogClose>
      <Button type="submit" loading={saving}>
        {t("save")}
      </Button>
    </DialogFooter>
  );
}
