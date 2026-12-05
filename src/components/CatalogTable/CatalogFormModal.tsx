"use client";

import { Box, Button, Checkbox, Group, Modal, Select, SimpleGrid, Stack, TextInput, Tooltip } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { translatedResolver } from "@/lib/form";
import type { CatalogField } from "./CatalogTable";

interface CatalogFormModalProps {
  title: string;
  fields: CatalogField[];
  /** Text by field accessor. A `boolean` field holds "true" or "false". */
  initialValues: Record<string, string>;
  schema: z.ZodType;
  /** A changed record cannot change the fields that are not editable. */
  isEdit: boolean;
  /** Returns `true` when the values are saved: the form closes then. */
  onSubmit: (values: Record<string, string>) => Promise<boolean>;
  onClose: () => void;
}

/** A form with one input for each field of a catalog record. */
export function CatalogFormModal({
  title,
  fields,
  initialValues,
  schema,
  isEdit,
  onSubmit,
  onClose,
}: CatalogFormModalProps) {
  const t = useTranslations("catalogs");
  const tv = useTranslations("validation");
  const form = useForm<Record<string, string>>({ initialValues, validate: translatedResolver(schema, tv) });

  const submit = form.onSubmit(async (values) => {
    if (await onSubmit(values)) onClose();
  });

  const flags = fields.filter((field) => field.kind === "boolean");
  const inputs = fields.filter((field) => field.kind !== "boolean");
  const twoColumns = inputs.length > 4;

  const input = (field: CatalogField, index: number) => {
    const { accessor } = field;
    const disabled = isEdit && field.editable === false;

    if (field.kind === "select") {
      return (
        <Select
          label={field.title}
          placeholder={t("choose")}
          withAsterisk={field.required}
          disabled={disabled}
          data={field.options?.filter((option) => !option.hidden || option.value === initialValues[accessor])}
          allowDeselect={!field.required}
          clearable={!field.required}
          value={form.values[accessor] || null}
          error={form.errors[accessor]}
          onChange={(value) => form.setFieldValue(accessor, value ?? "")}
        />
      );
    }

    return (
      <TextInput
        label={field.title}
        placeholder={field.placeholder}
        withAsterisk={field.required}
        disabled={disabled}
        data-autofocus={index === 0 || undefined}
        inputMode={field.kind === "number" ? "numeric" : undefined}
        {...form.getInputProps(accessor)}
      />
    );
  };

  return (
    <Modal opened onClose={onClose} title={title} size={twoColumns ? "lg" : "md"}>
      <form onSubmit={submit}>
        <Stack>
          <SimpleGrid cols={{ base: 1, xs: twoColumns ? 2 : 1 }} verticalSpacing="md">
            {inputs.map((field, index) => {
              const isLocked = isEdit && field.editable === false;
              /** The last input of an odd number takes the whole row. */
              const isWide = twoColumns && index === inputs.length - 1 && inputs.length % 2 === 1;

              return (
                <Tooltip
                  key={field.accessor}
                  label={field.readOnlyHint}
                  disabled={!isLocked || !field.readOnlyHint}
                  multiline
                  maw={320}
                >
                  <Box style={isWide ? { gridColumn: "1 / -1" } : undefined}>{input(field, index)}</Box>
                </Tooltip>
              );
            })}
          </SimpleGrid>

          {flags.length > 0 && (
            <Group gap="xl">
              {flags.map((field) => (
                <Checkbox
                  key={field.accessor}
                  label={field.title}
                  disabled={isEdit && field.editable === false}
                  checked={form.values[field.accessor] === "true"}
                  onChange={(event) => form.setFieldValue(field.accessor, String(event.currentTarget.checked))}
                />
              ))}
            </Group>
          )}

          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={form.submitting}>
              {t("save")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
