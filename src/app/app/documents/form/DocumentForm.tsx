"use client";

import {
  ActionIcon,
  Anchor,
  Button,
  Group,
  Input,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
  Tooltip,
} from "@mantine/core";
import { DateInput, DateTimePicker } from "@mantine/dates";
import { type FormErrors, useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { CircleHelp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { LinkButton } from "@/components/LinkButton";
import { useTimeZone } from "@/components/TimeZoneProvider";
import type { DocumentStatus } from "@/db/schema";
import { addDays, fromLocalDateTime } from "@/lib/dates";
import {
  type DocumentFormValues,
  type FormDocumentType,
  type FormField,
  formConfig,
  requiredValueKeys,
} from "@/lib/document-form";
import { documentHref } from "@/lib/document-sections";
import { toDecimal } from "@/lib/money";
import type { DocumentActionError } from "@/server/document-errors";
import type { BaseDocument, DocumentFormOptions, FormOption } from "@/server/document-form";
import { saveDocumentAction, searchProductsAction } from "../actions";
import { DocumentError } from "../DocumentError";
import { LinesEditor, withEmptyLine } from "./LinesEditor";
import { isDecimal, toDecimalText } from "@/lib/numbers";

interface DocumentFormProps {
  type: FormDocumentType;
  /** A saved document that is being edited; `null` for a new one. */
  saved: { id: string; number: string; status: DocumentStatus } | null;
  initialValues: DocumentFormValues;
  options: DocumentFormOptions;
  base: BaseDocument | null;
  back: string | null;
  /** Where "Cancel" leads. */
  cancelHref: string;
}

export function DocumentForm({ type, saved, initialValues, options, base, back, cancelHref }: DocumentFormProps) {
  const t = useTranslations("documentForm");
  const tf = useTranslations("document.fields");
  const td = useTranslations("documents");
  const tdoc = useTranslations("document");
  const tv = useTranslations("validation");
  const te = useTranslations("errors");
  const timeZone = useTimeZone();
  const router = useRouter();
  const config = formConfig(type);
  const [saving, setSaving] = useState<"save" | "post" | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);

  let initialLines = config.lines ? initialValues.lines : [];
  if (config.lines && !config.basedOnly) initialLines = withEmptyLine(initialLines);

  const form = useForm<DocumentFormValues>({
    initialValues: { ...initialValues, lines: initialLines },
    validate: (values) => {
      const errors: FormErrors = {};

      for (const key of requiredValueKeys(type)) {
        if (!values[key]) errors[key] = tv("required");
      }
      if (values.targetWarehouseId && values.targetWarehouseId === values.warehouseId) {
        errors.targetWarehouseId = t("sameWarehouse");
      }
      if (config.fields.includes("total") && values.total) {
        if (!isDecimal(values.total)) errors.total = tv("invalidNumber");
        else if (!toDecimal(values.total).gt(0)) errors.total = tv("positiveNumber");
      }

      values.lines.forEach((line, index) => {
        if (!line.productId) return;

        if (!isDecimal(line.quantity)) errors[`lines.${index}.quantity`] = tv("invalidNumber");
        else if (!toDecimal(line.quantity).gt(0)) errors[`lines.${index}.quantity`] = tv("positiveNumber");
        if (config.lines !== "none" && !isDecimal(line.price)) errors[`lines.${index}.price`] = tv("invalidNumber");
      });

      return errors;
    },
  });
  const values = form.getValues();

  const submit = async (post: boolean) => {
    if (form.validate().hasErrors) return;

    setSaving(post ? "post" : "save");
    setError(null);
    try {
      const result = await saveDocumentAction(
        {
          type,
          date: values.date ? fromLocalDateTime(values.date, timeZone) : null,
          counterpartyId: values.counterpartyId,
          warehouseId: values.warehouseId,
          targetWarehouseId: values.targetWarehouseId,
          cashAccountId: values.cashAccountId,
          priceCategoryId: values.priceCategoryId,
          releasedById: values.releasedById,
          baseDocumentId: values.baseDocumentId,
          paymentDueDate: values.paymentDueDate,
          externalNumber: values.externalNumber,
          total: config.lines ? undefined : `${values.negative ? "-" : ""}${values.total}`,
          comment: values.comment,
          lines: values.lines.flatMap((line) => {
            if (!line.productId) return [];

            const { productId, quantity, price } = line;
            if (config.lines === "none") return { productId, quantity };
            return config.lines === "cost" ? { productId, quantity, unitCost: price } : { productId, quantity, price };
          }),
        },
        { documentId: saved?.id, post },
      );

      if (!result.ok) {
        setError(result.error);
        return;
      }
      notifications.show({ color: "green", message: t(post ? "savedAndPosted" : "saved") });
      router.push(documentHref(result.id, back));
      /** The hidden page keeps the form, so "Back" must not show a filled form that saves a copy. */
      if (!saved) form.reset();
    } catch {
      notifications.show({ color: "red", message: te("unexpected") });
    } finally {
      setSaving(null);
    }
  };

  /** Lines keep their prices when the category changes, so the user confirms the change first. */
  const changePriceCategory = (priceCategoryId: string | null) => {
    const apply = () => form.setFieldValue("priceCategoryId", priceCategoryId);
    const hasProducts = form.getValues().lines.some((line) => line.productId);

    if (!hasProducts || priceCategoryId === form.getValues().priceCategoryId) {
      apply();
      return;
    }
    modals.openConfirmModal({
      title: t("priceCategoryTitle"),
      children: <Text size="sm">{t("priceCategoryText")}</Text>,
      labels: { confirm: t("priceCategoryConfirm"), cancel: t("cancel") },
      onConfirm: apply,
    });
  };

  const counterpartyOf = (counterpartyId: string | null) =>
    options.counterparties.find((counterparty) => counterparty.id === counterpartyId);

  /** The day a sale is due: its date plus the credit days of the customer. */
  const dueDateFor = (creditDays: number | null | undefined, date: string | null) =>
    creditDays && date ? addDays(date.slice(0, 10), creditDays) : null;

  /** A sale to a customer with credit days moves its due date together with its date. */
  const onDateChange = (date: string | null) => {
    form.setFieldValue("date", date);

    const creditDays = counterpartyOf(form.getValues().counterpartyId)?.creditDays;
    if (type === "sale" && creditDays) form.setFieldValue("paymentDueDate", dueDateFor(creditDays, date));
  };

  /** The document takes the price category of its counterparty. A sale also takes the credit days. */
  const onCounterpartyChange = (counterpartyId: string | null) => {
    form.setFieldValue("counterpartyId", counterpartyId);

    const customer = counterpartyOf(counterpartyId);
    const priceCategoryId =
      config.counterpartyRole === "customer" ? customer?.customerPriceCategoryId : customer?.supplierPriceCategoryId;
    if (priceCategoryId && config.fields.includes("priceCategory")) changePriceCategory(priceCategoryId);
    if (type !== "sale") return;

    form.setFieldValue("paymentDueDate", dueDateFor(customer?.creditDays, form.getValues().date));
  };

  /** Hidden records are offered only when the document already uses them. */
  const choices = (items: FormOption[], key: keyof DocumentFormValues) =>
    items
      .filter((item) => !item.hidden || item.id === initialValues[key])
      .map((item) => ({ value: item.id, label: item.name }));

  const role = config.counterpartyRole ?? "any";
  const ofRole = options.counterparties.filter(
    (counterparty) => role === "any" || (role === "customer" ? counterparty.isCustomer : counterparty.isSupplier),
  );

  const fieldInput: Record<FormField, ReactNode> = {
    counterparty: (
      <Select
        label={tf(role === "any" ? "counterparty" : role)}
        data={choices(ofRole, "counterpartyId")}
        searchable
        withAsterisk
        disabled={base !== null}
        {...form.getInputProps("counterpartyId")}
        onChange={onCounterpartyChange}
      />
    ),
    warehouse: (
      <Select
        label={tf(config.fields.includes("targetWarehouse") ? "fromWarehouse" : "warehouse")}
        data={choices(options.warehouses, "warehouseId")}
        withAsterisk
        {...form.getInputProps("warehouseId")}
      />
    ),
    targetWarehouse: (
      <Select
        label={tf("toWarehouse")}
        data={choices(options.warehouses, "targetWarehouseId")}
        withAsterisk
        {...form.getInputProps("targetWarehouseId")}
      />
    ),
    cashAccount: (
      <Select
        label={tf("cashAccount")}
        data={choices(options.cashAccounts, "cashAccountId")}
        withAsterisk
        {...form.getInputProps("cashAccountId")}
      />
    ),
    priceCategory: (
      <Select
        label={tf("priceCategory")}
        data={choices(options.priceCategories, "priceCategoryId")}
        clearable
        {...form.getInputProps("priceCategoryId")}
        onChange={changePriceCategory}
      />
    ),
    releasedBy: (
      <Select
        label={tf("releasedBy")}
        data={choices(options.employees, "releasedById")}
        clearable
        {...form.getInputProps("releasedById")}
      />
    ),
    paymentDueDate: (
      <DateInput
        label={tf("paymentDueDate")}
        valueFormat="DD.MM.YYYY"
        clearable
        {...form.getInputProps("paymentDueDate")}
      />
    ),
    externalNumber: <TextInput label={tf("externalNumber")} {...form.getInputProps("externalNumber")} />,
    total: (
      <TextInput
        label={t("total")}
        inputMode="decimal"
        withAsterisk
        {...form.getInputProps("total")}
        onChange={(event) => form.setFieldValue("total", toDecimalText(event.currentTarget.value))}
      />
    ),
  };

  const posted = saved?.status === "posted";
  const busy = saving !== null;

  return (
    <Stack>
      <Group gap="sm" align="center">
        <Title order={2}>
          {saved
            ? tdoc("title", { type: td(`types.${type}`), number: saved.number })
            : t("newTitle", { type: td(`types.${type}`) })}
        </Title>
        <Tooltip label={td(`help.${type}`)} multiline w={340} events={{ hover: true, focus: true, touch: true }}>
          <ActionIcon variant="subtle" color="gray" radius="xl" aria-label={td("helpLabel")}>
            <CircleHelp size={18} />
          </ActionIcon>
        </Tooltip>
        {saved && <DocumentStatusBadge type={type} status={saved.status} />}
      </Group>

      <Paper p="md">
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
            <DateTimePicker
              label={t("date")}
              placeholder={t("noDate")}
              valueFormat="DD.MM.YYYY HH:mm"
              clearable
              {...form.getInputProps("date")}
              onChange={onDateChange}
            />
            {config.sign && (
              <Input.Wrapper label={t(`sign.${config.sign}.label`)}>
                <SegmentedControl
                  fullWidth
                  data={[
                    { value: "positive", label: t(`sign.${config.sign}.positive`) },
                    { value: "negative", label: t(`sign.${config.sign}.negative`) },
                  ]}
                  value={values.negative ? "negative" : "positive"}
                  onChange={(value) => form.setFieldValue("negative", value === "negative")}
                />
              </Input.Wrapper>
            )}
            {config.fields.map((field) => (
              <div key={field}>{fieldInput[field]}</div>
            ))}
          </SimpleGrid>

          {base && (
            <Text size="sm">
              <Text component="span" inherit c="dimmed">
                {t("base")}:{" "}
              </Text>
              <Anchor component={Link} href={documentHref(base.id, back)} inherit>
                {td(`types.${base.type}`)} № {base.number}
              </Anchor>
            </Text>
          )}

          <Textarea label={t("comment")} autosize minRows={1} {...form.getInputProps("comment")} />
        </Stack>
      </Paper>

      {config.lines && (
        <LinesEditor
          form={form}
          value={config.lines}
          fixed={config.basedOnly === true}
          searchProducts={(query) =>
            searchProductsAction({
              query,
              warehouseId: values.warehouseId,
              priceCategoryId: values.priceCategoryId,
              date: values.date ? fromLocalDateTime(values.date, timeZone) : null,
              documentId: saved?.id ?? null,
            })
          }
        />
      )}

      {error && <DocumentError error={error} />}

      <Group gap="xs">
        <Tooltip label={t("dateNeeded")} disabled={!posted || values.date !== null}>
          <Button
            variant={posted ? "filled" : "default"}
            loading={saving === "save"}
            disabled={busy || (posted && !values.date)}
            onClick={() => submit(false)}
          >
            {t("save")}
          </Button>
        </Tooltip>
        {!posted && (
          <Tooltip label={t("dateNeeded")} disabled={values.date !== null}>
            <Button loading={saving === "post"} disabled={busy || !values.date} onClick={() => submit(true)}>
              {t("saveAndPost")}
            </Button>
          </Tooltip>
        )}
        <LinkButton href={cancelHref} variant="subtle" color="gray">
          {t("cancel")}
        </LinkButton>
      </Group>
    </Stack>
  );
}
