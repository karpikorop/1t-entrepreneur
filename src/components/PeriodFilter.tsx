"use client";

import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { use, useState } from "react";
import { StackedFiltersContext } from "@/components/FilterBar";
import { Field } from "@/components/form/Field";
import { Calendar } from "@/components/ui/calendar";
import { controlClass } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDayRange, fromCalendarDay, toCalendarDay } from "@/lib/calendar-days";
import { monthOf, yearOf } from "@/lib/dates";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { cn } from "@/lib/utils";

export interface Period {
  from: string;
  to: string;
}

interface PeriodFilterProps {
  /** `null` means all time. */
  value: Period | null;
  /** "YYYY-MM-DD" in the organization's time zone. */
  today: string;
  onChange: (period: Period | null) => void;
}

export function PeriodPicker({ value, onChange }: Omit<PeriodFilterProps, "today">) {
  const t = useTranslations("documentList");
  const stacked = use(StackedFiltersContext);
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  /** Holds the first picked day until the second one is picked. */
  const [firstDay, setFirstDay] = useState<string | null>(null);

  const shown = firstDay ? { from: firstDay, to: firstDay } : value;

  const pick = (day: string) => {
    if (!firstDay) {
      setFirstDay(day);
      return;
    }

    onChange(firstDay <= day ? { from: firstDay, to: day } : { from: day, to: firstDay });
    setFirstDay(null);
    setOpen(false);
  };

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setFirstDay(null);
  };

  const picker = (id?: string) => (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          className={cn(
            controlClass,
            "flex h-10 items-center gap-2 px-3 text-left whitespace-nowrap tabular-nums md:h-9",
            !stacked && "w-auto",
          )}
        >
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
          {value ? formatDayRange(value.from, value.to) : t("allTime")}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="range"
          numberOfMonths={isDesktop ? 2 : 1}
          defaultMonth={value ? toCalendarDay(value.from) : undefined}
          selected={shown ? { from: toCalendarDay(shown.from), to: toCalendarDay(shown.to) } : undefined}
          onDayClick={(day) => pick(fromCalendarDay(day))}
        />
      </PopoverContent>
    </Popover>
  );

  return stacked ? <Field label={t("period")}>{({ id }) => picker(id)}</Field> : picker();
}

/** Buttons for common periods, shown next to the period picker. */
export function QuickPeriods({ value, today, onChange }: PeriodFilterProps) {
  const t = useTranslations("documentList");
  const options: { label: string; period: Period | null }[] = [
    { label: t("today"), period: { from: today, to: today } },
    { label: t("thisMonth"), period: monthOf(today) },
    { label: t("lastMonth"), period: monthOf(today, 1) },
    { label: t("year"), period: yearOf(today) },
    { label: t("allTime"), period: null },
  ];
  const isActive = (period: Period | null) =>
    period === null ? value === null : value?.from === period.from && value.to === period.to;

  return (
    <div
      role="group"
      aria-label={t("quickPeriod")}
      className="scrollbar-none -mx-4 flex min-w-0 gap-1.5 overflow-x-auto px-4 py-0.5 md:mx-0 md:gap-0.5 md:px-0"
    >
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={isActive(option.period)}
          onClick={() => onChange(option.period)}
          className="h-9 shrink-0 rounded-full border px-3.5 text-[0.8125rem] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground md:h-7.5 md:rounded-md md:border-transparent md:px-2.5 md:hover:bg-accent md:aria-pressed:border-transparent md:aria-pressed:bg-brand-soft md:aria-pressed:text-brand-strong"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
