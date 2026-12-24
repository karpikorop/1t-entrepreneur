"use client";

import { CalendarDays, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { controlClass, Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { fromCalendarDay, parseTypedDate, toCalendarDay } from "@/lib/calendar-days";
import { formatCalendarDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { type ControlProps, Field, type FieldProps } from "./Field";

const sideButtonClass =
  "absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground";

interface DateInputProps extends Partial<ControlProps> {
  /** "YYYY-MM-DD". */
  value: string | null;
  onChange: (value: string | null) => void;
  /** An empty text removes the date. Without it the old date comes back. */
  clearable?: boolean;
  className?: string;
}

/** A date that the user types or picks in a calendar. */
export function DateInput({ value, onChange, clearable = false, className, ...control }: DateInputProps) {
  const t = useTranslations("frame");
  const tp = useTranslations("placeholder");
  const [open, setOpen] = useState(false);
  /** The typed text until the user leaves the field. `null` shows the value. */
  const [typed, setTyped] = useState<string | null>(null);

  const commit = () => {
    if (typed === null) {
      return;
    }

    const date = parseTypedDate(typed);
    if (date && date !== value) {
      onChange(date);
    } else if (!typed.trim() && clearable && value) {
      onChange(null);
    }
    setTyped(null);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn("relative", className)}>
        <Input
          {...control}
          inputMode="numeric"
          placeholder={tp("date")}
          value={typed ?? (value ? formatCalendarDate(value) : "")}
          onChange={(event) => setTyped(event.currentTarget.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
          className="pr-9 tabular-nums"
        />
        <PopoverTrigger aria-label={t("openCalendar")} className={sideButtonClass}>
          <CalendarDays className="size-4" />
        </PopoverTrigger>
      </div>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={value ? toCalendarDay(value) : undefined}
          defaultMonth={value ? toCalendarDay(value) : undefined}
          onDayClick={(day) => {
            onChange(fromCalendarDay(day));
            setTyped(null);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

type DateFieldProps = FieldProps & Pick<DateInputProps, "value" | "onChange" | "clearable">;

export function DateField({ label, description, error, required, className, ...input }: DateFieldProps) {
  return (
    <Field label={label} description={description} error={error} required={required} className={className}>
      {(control) => <DateInput {...input} {...control} />}
    </Field>
  );
}

const MIDNIGHT = "00:00:00";

interface DateTimeFieldProps extends FieldProps {
  /** "YYYY-MM-DD HH:mm:ss". */
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
}

/** A date with a time. The first picked date starts at midnight. */
export function DateTimeField({ value, onChange, placeholder, ...field }: DateTimeFieldProps) {
  const t = useTranslations("frame");
  const [open, setOpen] = useState(false);
  const [date, time = MIDNIGHT] = value?.split(" ") ?? [];

  return (
    <Field {...field}>
      {(control) => (
        <Popover open={open} onOpenChange={setOpen}>
          <div className="relative">
            <PopoverTrigger asChild>
              <button
                type="button"
                {...control}
                className={cn(controlClass, "flex h-10 items-center pr-9 pl-3 text-left tabular-nums md:h-9")}
              >
                {date ? (
                  `${formatCalendarDate(date)} ${time.slice(0, 5)}`
                ) : (
                  <span className="text-muted-foreground/75">{placeholder}</span>
                )}
              </button>
            </PopoverTrigger>
            {value ? (
              <button type="button" aria-label={t("clear")} onClick={() => onChange(null)} className={sideButtonClass}>
                <X className="size-4" />
              </button>
            ) : (
              <CalendarDays className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            )}
          </div>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={date ? toCalendarDay(date) : undefined}
              defaultMonth={date ? toCalendarDay(date) : undefined}
              onDayClick={(day) => onChange(`${fromCalendarDay(day)} ${time}`)}
            />
            <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
              <span className="text-sm text-muted-foreground">{t("time")}</span>
              <Input
                type="time"
                aria-label={t("time")}
                value={time.slice(0, 5)}
                disabled={!date}
                onChange={(event) => {
                  if (event.currentTarget.value) {
                    onChange(`${date} ${event.currentTarget.value}:00`);
                  }
                }}
                className="w-28 tabular-nums"
              />
            </div>
          </PopoverContent>
        </Popover>
      )}
    </Field>
  );
}
