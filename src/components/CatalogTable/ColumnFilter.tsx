"use client";

import { Button, Checkbox, Group, ScrollArea, Stack, TextInput } from "@mantine/core";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { type ColumnKind, rangeValue, readList, readRange } from "@/lib/table-params";

interface ColumnFilterProps {
  kind: ColumnKind;
  /** The filter of this column in the URL. */
  value: string | undefined;
  options?: { value: string; label: string }[];
  /** `null` removes the filter. */
  onApply: (value: string | null) => void;
}

/** The content of a column filter popover. The filter works after "Apply" or Enter. */
export function ColumnFilter({ kind, value = "", options = [], onApply }: ColumnFilterProps) {
  const t = useTranslations("catalogs.filter");
  const [text, setText] = useState(value);
  const [range, setRange] = useState(() => readRange(value));
  const [selected, setSelected] = useState(() => readList(value));

  const apply = (event: FormEvent) => {
    event.preventDefault();

    if (kind === "text") onApply(text.trim() || null);
    if (kind === "number") onApply(rangeValue(range.from, range.to));
    if (kind === "select" || kind === "boolean") onApply(selected.join(",") || null);
  };

  return (
    <form onSubmit={apply}>
      <Stack gap="xs" w={220}>
        {kind === "text" && (
          <TextInput
            size="xs"
            placeholder={t("text")}
            data-autofocus
            value={text}
            onChange={(event) => setText(event.currentTarget.value)}
          />
        )}

        {kind === "number" && (
          <Group gap="xs" grow>
            <TextInput
              size="xs"
              placeholder={t("from")}
              inputMode="decimal"
              data-autofocus
              value={range.from}
              onChange={(event) => setRange({ ...range, from: event.currentTarget.value })}
            />
            <TextInput
              size="xs"
              placeholder={t("to")}
              inputMode="decimal"
              value={range.to}
              onChange={(event) => setRange({ ...range, to: event.currentTarget.value })}
            />
          </Group>
        )}

        {(kind === "select" || kind === "boolean") && (
          <ScrollArea.Autosize mah={240}>
            <Checkbox.Group value={selected} onChange={setSelected}>
              <Stack gap={6}>
                {options.map((option) => (
                  <Checkbox key={option.value} size="xs" value={option.value} label={option.label} />
                ))}
              </Stack>
            </Checkbox.Group>
          </ScrollArea.Autosize>
        )}

        <Group justify="space-between">
          <Button size="compact-xs" variant="subtle" color="gray" onClick={() => onApply(null)}>
            {t("reset")}
          </Button>
          <Button size="compact-xs" type="submit">
            {t("apply")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
