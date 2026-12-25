"use client";

import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Chip } from "@/components/Chip";
import { FilterField } from "@/components/FilterBar";
import { InputButton } from "@/components/form/InputButton";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDayRange, fromCalendarDay, toCalendarDay } from "@/lib/calendar-days";
import { monthOf, yearOf } from "@/lib/dates";
import { useIsDesktop } from "@/lib/use-is-desktop";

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

  return (
    <FilterField label={t("period")}>
      {({ id }) => (
        <Popover open={open} onOpenChange={changeOpen}>
          <PopoverTrigger asChild>
            <InputButton
              id={id}
              before={<CalendarDays className="size-4 shrink-0 text-muted-foreground" />}
              text={value ? formatDayRange(value.from, value.to) : t("allTime")}
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="range"
              numberOfMonths={isDesktop ? 2 : 1}
              defaultMonth={value ? toCalendarDay(value.from) : undefined}
              selected={shown ? { from: toCalendarDay(shown.from), to: toCalendarDay(shown.to) } : undefined}
              onSelect={(_, day) => pick(fromCalendarDay(day))}
            />
          </PopoverContent>
        </Popover>
      )}
    </FilterField>
  );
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
        <Chip
          key={option.label}
          aria-pressed={isActive(option.period)}
          onClick={() => onChange(option.period)}
          className="hover:text-foreground md:h-7.5 md:rounded-md md:border-transparent md:px-2.5 md:hover:bg-accent md:aria-pressed:border-transparent md:aria-pressed:bg-brand-soft md:aria-pressed:text-brand-strong"
        >
          {option.label}
        </Chip>
      ))}
    </div>
  );
}
