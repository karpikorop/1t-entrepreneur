"use client";

import { createContext, type ReactNode, use, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useFocusReturn } from "@/lib/use-focus-return";

export interface ConfirmRequest {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Shows the confirm button in red. */
  destructive?: boolean;
  onConfirm: () => void;
}

type AskToConfirm = (request: ConfirmRequest) => void;

const ConfirmContext = createContext<AskToConfirm | null>(null);

/** Returns a function that asks the user to confirm an action before it runs. */
export function useConfirm(): AskToConfirm {
  const ask = use(ConfirmContext);
  if (!ask) {
    throw new Error("useConfirm() needs a ConfirmProvider");
  }
  return ask;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { rememberFocus, returnFocus } = useFocusReturn();
  /** Stays after the window closes, so its text does not disappear during the closing animation. */
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  const ask: AskToConfirm = (next) => {
    setRequest(next);
    setOpen(true);
  };

  return (
    <ConfirmContext value={ask}>
      {children}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent onOpenAutoFocus={rememberFocus} onCloseAutoFocus={returnFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>{request?.title}</AlertDialogTitle>
            <AlertDialogDescription>{request?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{request?.cancelLabel}</AlertDialogCancel>
            <AlertDialogAction variant={request?.destructive ? "destructive" : "default"} onClick={request?.onConfirm}>
              {request?.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext>
  );
}
