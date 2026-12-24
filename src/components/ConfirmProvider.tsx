"use client";

import { AlertDialog } from "radix-ui";
import { createContext, type ReactNode, use, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogActions, overlayClass, windowClass } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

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
  /** Stays after the window closes, so its text does not disappear during the closing animation. */
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  const ask: AskToConfirm = (next) => {
    setRequest(next);
    setOpen(true);
  };

  return (
    <ConfirmContext value={ask}>
      {children}
      <AlertDialog.Root open={open} onOpenChange={setOpen}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className={cn(overlayClass, "z-60")} />
          <AlertDialog.Content
            className={cn(
              windowClass,
              "z-60 gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:pb-5",
            )}
          >
            <div className="space-y-1.5">
              <AlertDialog.Title className="text-base font-semibold tracking-tight">{request?.title}</AlertDialog.Title>
              <AlertDialog.Description className="text-sm text-pretty text-muted-foreground">
                {request?.text}
              </AlertDialog.Description>
            </div>
            <DialogActions>
              <AlertDialog.Cancel asChild>
                <Button variant="outline">{request?.cancelLabel}</Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button variant={request?.destructive ? "destructive" : "default"} onClick={request?.onConfirm}>
                  {request?.confirmLabel}
                </Button>
              </AlertDialog.Action>
            </DialogActions>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext>
  );
}
