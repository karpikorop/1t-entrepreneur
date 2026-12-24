"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker, type DayPickerProps } from "react-day-picker";
import { uk } from "react-day-picker/locale/uk";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const cellClass = "p-0 text-center text-sm";

/** Every state of a day is a class on its cell, and the button inside takes its look from that class. */
function Calendar({ className, classNames, ...props }: DayPickerProps) {
  return (
    <DayPicker
      locale={uk}
      weekStartsOn={1}
      showOutsideDays
      className={cn("w-fit p-3 [--cell-size:--spacing(10)] md:[--cell-size:--spacing(9)]", className)}
      classNames={{
        months: "relative flex flex-col gap-6 md:flex-row",
        month: "flex flex-col gap-2",
        nav: "absolute inset-x-0 top-0 z-10 flex justify-between",
        button_previous: buttonVariants({ variant: "ghost", size: "icon-sm" }),
        button_next: buttonVariants({ variant: "ghost", size: "icon-sm" }),
        month_caption: "flex h-9 items-center justify-center md:h-8",
        caption_label: "text-sm font-semibold capitalize",
        month_grid: "border-collapse",
        weekdays: "flex",
        weekday: "h-8 w-(--cell-size) text-center text-xs leading-8 font-normal text-muted-foreground capitalize",
        week: "mt-0.5 flex",
        day: cn(cellClass, "group size-(--cell-size)"),
        day_button:
          "size-(--cell-size) rounded-md tabular-nums transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 group-[.is-selected]:bg-primary group-[.is-selected]:text-primary-foreground group-[.is-middle]:rounded-none group-[.is-middle]:bg-accent group-[.is-middle]:text-foreground",
        selected: "is-selected",
        range_start: "rounded-l-md bg-accent",
        range_middle: "is-middle",
        range_end: "rounded-r-md bg-accent",
        today: "font-bold text-brand-strong",
        outside: "text-muted-foreground/60",
        disabled: "opacity-40",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => (orientation === "left" ? <ChevronLeft /> : <ChevronRight />),
      }}
      {...props}
    />
  );
}

export { Calendar };
