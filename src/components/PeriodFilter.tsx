"use client";

import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FilterField } from "@/components/FilterBar";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
          <PopoverTrigger id={id} render={<Button variant="outline" className="justify-start px-3 font-normal" />}>
            <CalendarDays className="text-muted-foreground" />
            {value ? formatDayRange(value.from, value.to) : t("allTime")}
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
  const options = [
    { key: "today", period: { from: today, to: today } },
    { key: "thisMonth", period: monthOf(today) },
    { key: "lastMonth", period: monthOf(today, 1) },
    { key: "year", period: yearOf(today) },
    { key: "allTime", period: null },
  ] as const;
  const active = options.find(({ period }) =>
    period === null ? value === null : value?.from === period.from && value.to === period.to,
  );

  return (
    <ToggleGroup
      size="sm"
      aria-label={t("quickPeriod")}
      value={active ? [active.key] : []}
      onValueChange={([key]) => {
        const chosen = options.find((option) => option.key === key);
        if (chosen) {
          onChange(chosen.period);
        }
      }}
    >
      {options.map(({ key }) => (
        <ToggleGroupItem key={key} value={key}>
          {t(key)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
