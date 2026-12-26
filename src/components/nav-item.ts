import { cn } from "@/lib/utils";

/** The look of one item in a menu column. */
export const getNavItemClass = (isActive: boolean): string =>
  cn(
    "relative flex h-11 items-center gap-3 rounded-lg px-3 text-left text-[0.9375rem] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 md:h-8.5 md:gap-2.5 md:px-2.5 md:text-sm [&_svg]:size-5 [&_svg]:shrink-0 md:[&_svg]:size-4.5",
    isActive &&
      "bg-card text-foreground shadow-xs hover:bg-card dark:bg-white/8 dark:hover:bg-white/8 [&_svg]:text-brand",
  );
