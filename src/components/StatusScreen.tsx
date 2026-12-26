import type { ReactNode } from "react";
import { StackedBoxes } from "./StackedBoxes";

interface StatusScreenProps {
  code?: string;
  message: string;
  actions: ReactNode;
}

export function StatusScreen({ code, message, actions }: StatusScreenProps) {
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center gap-6 p-6 text-center">
      <StackedBoxes className="max-w-48 text-foreground/25 [--box:var(--card)]" />
      <div className="space-y-1">
        {code && <h1 className="text-4xl font-semibold tracking-tight tabular-nums">{code}</h1>}
        <p className="text-base text-muted-foreground">{message}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  );
}
