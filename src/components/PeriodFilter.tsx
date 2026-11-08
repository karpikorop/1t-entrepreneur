"use client";

import { Button, Group, Text } from "@mantine/core";
import { DatePickerInput, type DatesRangeValue } from "@mantine/dates";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { monthOf, yearOf } from "@/lib/dates";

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
  const chosen: DatesRangeValue<string> = value ? [value.from, value.to] : [null, null];
  /** Holds the first picked day until the second one is picked. */
  const [range, setRange] = useState(chosen);
  const [shownPeriod, setShownPeriod] = useState(value);

  if (value?.from !== shownPeriod?.from || value?.to !== shownPeriod?.to) {
    setShownPeriod(value);
    setRange(chosen);
  }

  return (
    <DatePickerInput
      type="range"
      label={t("period")}
      placeholder={t("allTime")}
      valueFormat="DD.MM.YYYY"
      value={range}
      onChange={(next) => {
        setRange(next);
        const [from, to] = next;
        if (from && to) onChange({ from, to });
      }}
      onDropdownClose={() => setRange((current) => (current[1] ? current : chosen))}
      allowSingleDateInRange
      miw={220}
      w={{ base: "100%", xs: "auto" }}
    />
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
    <Group gap={4}>
      <Text size="sm" c="dimmed" mr={4}>
        {t("quickPeriod")}
      </Text>
      {options.map((option) => (
        <Button
          key={option.label}
          size="compact-sm"
          variant={isActive(option.period) ? "light" : "subtle"}
          color={isActive(option.period) ? undefined : "gray"}
          onClick={() => onChange(option.period)}
        >
          {option.label}
        </Button>
      ))}
    </Group>
  );
}
