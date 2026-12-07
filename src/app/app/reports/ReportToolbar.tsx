"use client";

import { ActionIcon, Button, Checkbox, Divider, Group, Popover, Stack, Title, Tooltip } from "@mantine/core";
import { ChevronsDownUp, ChevronsUpDown, Columns3, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReportColumn } from "@/lib/report";

interface ColumnsMenuProps {
  columns: ReportColumn[];
  hiddenKeys: string[];
  onChange: (hiddenKeys: string[]) => void;
}

/** A button with a checkbox for each column and one for all of them. A column without a check is hidden. */
function ColumnsMenu({ columns, hiddenKeys, onChange }: ColumnsMenuProps) {
  const t = useTranslations("reports.pick");
  const keys = columns.map((column) => column.key);
  const shownKeys = keys.filter((key) => !hiddenKeys.includes(key));

  return (
    <Popover position="bottom-end" shadow="md">
      <Popover.Target>
        <Button variant="default" leftSection={<Columns3 size={16} />}>
          {t("columns")}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Checkbox
          size="sm"
          label={t("allColumns")}
          checked={shownKeys.length === keys.length}
          indeterminate={shownKeys.length > 0 && shownKeys.length < keys.length}
          onChange={() => onChange(shownKeys.length === keys.length ? keys : [])}
        />
        <Divider my="xs" />
        <Checkbox.Group
          value={shownKeys}
          onChange={(shownKeys) => onChange(keys.filter((key) => !shownKeys.includes(key)))}
        >
          <Stack gap="xs">
            {columns.map((column) => (
              <Checkbox key={column.key} size="sm" value={column.key} label={column.title} />
            ))}
          </Stack>
        </Checkbox.Group>
      </Popover.Dropdown>
    </Popover>
  );
}

interface ReportToolbarProps {
  title: string;
  /** The report has a table, so it can be printed. */
  printable: boolean;
  /** How many rows the user chose to print. Zero prints all rows. */
  chosenCount: number;
  /** Shows the buttons that open and close all rows. */
  expandable: boolean;
  onOpenAll: () => void;
  onCloseAll: () => void;
  /** Shows the columns menu. */
  columns?: ColumnsMenuProps;
}

/** The title of a report and its buttons. */
export function ReportToolbar({ title, printable, chosenCount, expandable, columns, ...on }: ReportToolbarProps) {
  const t = useTranslations("reports");

  return (
    <Group justify="space-between">
      <Title order={2}>{title}</Title>
      <Group gap="xs">
        {expandable && (
          <ActionIcon.Group>
            <Tooltip label={t("expandAll")}>
              <ActionIcon variant="default" size="lg" aria-label={t("expandAll")} onClick={on.onOpenAll}>
                <ChevronsUpDown size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t("collapseAll")}>
              <ActionIcon variant="default" size="lg" aria-label={t("collapseAll")} onClick={on.onCloseAll}>
                <ChevronsDownUp size={16} />
              </ActionIcon>
            </Tooltip>
          </ActionIcon.Group>
        )}
        {columns && <ColumnsMenu {...columns} />}
        <Button
          variant="default"
          leftSection={<Printer size={16} />}
          disabled={!printable}
          onClick={() => window.print()}
        >
          {chosenCount > 0 ? t("pick.printSelected", { count: chosenCount }) : t("filters.print")}
        </Button>
      </Group>
    </Group>
  );
}
