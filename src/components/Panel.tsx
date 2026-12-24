import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelProps {
  title?: ReactNode;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A part of a page with a border around it. A phone has no room for a second border, so there it is plain. */
export function Panel({ title, note, className, children }: PanelProps) {
  return (
    <section className={cn("min-w-0 md:overflow-hidden md:rounded-xl md:border", className)}>
      {title && (
        <header className="flex items-baseline gap-2.5 pb-3 md:border-b md:px-5 md:py-3.5">
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {note && <span className="text-sm text-muted-foreground tabular-nums">{note}</span>}
        </header>
      )}
      {children}
    </section>
  );
}
