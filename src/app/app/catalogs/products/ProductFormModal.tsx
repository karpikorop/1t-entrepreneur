"use client";

import { Button, Divider, Group, Modal, Select, SimpleGrid, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { translatedResolver } from "@/lib/form";
import { toDecimal } from "@/lib/money";
import type { ProductRow } from "@/server/catalogs";
import { saveProductAction } from "./actions";
import { type ProductFormValues, productFormSchema } from "./schemas";

export interface ProductFormState {
  /** `copy` creates a new product from the values of `product`, `edit` changes `product`. */
  mode: "create" | "copy" | "edit";
  product?: ProductRow;
}

interface ProductFormModalProps extends ProductFormState {
  units: { id: string; name: string; isDefault: boolean }[];
  categories: { id: string; name: string }[];
  onClose: () => void;
}

/** A price as the user types it: "12.5000" → "12.5". */
const priceText = (price: string | undefined): string => (price ? toDecimal(price).toString() : "");

export function ProductFormModal({ mode, product, units, categories, onClose }: ProductFormModalProps) {
  const t = useTranslations("catalogs");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");

  const initialPrices = Object.fromEntries(
    categories.map((category) => [category.id, priceText(product?.prices[category.id])]),
  );

  const form = useForm<ProductFormValues>({
    initialValues: {
      name: product?.name ?? "",
      fullName: product?.fullName ?? "",
      unitId: product?.unitId ?? (units.find((unit) => unit.isDefault)?.id ?? ""),
      comment: product?.comment ?? "",
      prices: initialPrices,
    },
    validate: translatedResolver(productFormSchema, tv),
  });

  const isEdit = mode === "edit";

  const submit = form.onSubmit(async (values) => {
    if (isEdit) {
      /** The price history has no "no price" record, so an existing price cannot become empty. */
      const cleared = Object.keys(initialPrices).filter((id) => initialPrices[id] && !values.prices[id].trim());
      cleared.forEach((id) => form.setFieldError(`prices.${id}`, t("products.priceRequired")));
      if (cleared.length > 0) return;
    }

    /** An edit sends only the prices that the user changed, so the history gets no equal rows. */
    const prices = isEdit
      ? Object.fromEntries(Object.entries(values.prices).filter(([id, price]) => price !== initialPrices[id]))
      : values.prices;

    try {
      const result = await saveProductAction({ ...values, prices }, isEdit ? product?.id : undefined);
      if (!result.ok) {
        notifications.show({ color: "red", message: t("saveFailed") });
        return;
      }

      notifications.show({ color: "green", message: t(isEdit ? "products.saved" : "products.created") });
      onClose();
    } catch {
      notifications.show({ color: "red", message: t("saveFailed") });
    }
  });

  return (
    <Modal opened onClose={onClose} title={t(isEdit ? "products.editTitle" : "products.newTitle")} size="lg">
      <form onSubmit={submit}>
        <Stack>
          <TextInput
            label={t("products.name")}
            placeholder={tp("productName")}
            withAsterisk
            data-autofocus
            {...form.getInputProps("name")}
          />
          <TextInput
            label={t("products.fullName")}
            placeholder={tp("productFullName")}
            {...form.getInputProps("fullName")}
          />
          <Select
            label={t("products.unitFull")}
            placeholder={tp("unit")}
            withAsterisk
            data={units.map((unit) => ({ value: unit.id, label: unit.name }))}
            allowDeselect={false}
            {...form.getInputProps("unitId")}
          />
          <Textarea
            label={t("products.comment")}
            placeholder={tp("comment")}
            autosize
            minRows={2}
            {...form.getInputProps("comment")}
          />

          <Divider label={t("products.prices")} labelPosition="left" />
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            {categories.map((category) => (
              <TextInput
                key={category.id}
                label={category.name}
                placeholder={tp("price")}
                inputMode="decimal"
                styles={{ input: { textAlign: "right" } }}
                {...form.getInputProps(`prices.${category.id}`)}
              />
            ))}
          </SimpleGrid>
          {isEdit && (
            <Text size="sm" c="dimmed">
              {t("products.pricesHint")}
            </Text>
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
