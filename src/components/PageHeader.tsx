import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  /** A short fact next to the title, for example how many records the page has. */
  note?: ReactNode;
  /** The buttons on the right. */
  children?: ReactNode;
}

export function PageHeader({ title, note, children }: PageHeaderProps) {
  return (
    <header className="flex min-h-10 items-center justify-between gap-4 md:min-h-9">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight md:text-[1.375rem]">{title}</h1>
        {note !== undefined && <span className="text-sm text-muted-foreground tabular-nums">{note}</span>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}
