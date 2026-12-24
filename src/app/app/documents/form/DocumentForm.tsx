"use client";

import { CircleHelp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/ConfirmProvider";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { SelectField } from "@/components/form/Combobox";
import { DateField, DateTimeField } from "@/components/form/DateField";
import { Field } from "@/components/form/Field";
import { TextareaField, TextField } from "@/components/form/TextField";
import { LinkButton } from "@/components/LinkButton";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Segmented } from "@/components/Segmented";
import { Hint } from "@/components/Hint";
import type { DocumentStatus } from "@/db/schema";
import { addDays, fromLocalDateTime } from "@/lib/dates";
import {
  type DocumentFormValues,
  type FormDocumentType,
  type FormField,
  type FormLine,
  formConfig,
  requiredValueKeys,
} from "@/lib/document-form";
import { documentHref } from "@/lib/document-sections";
import { toDecimal, toMoney, toQuantity } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import type { DocumentActionError } from "@/server/document-errors";
import type { BaseDocument, DocumentFormOptions, FormOption } from "@/server/document-form";
import { saveDocumentAction, searchProductsAction } from "../actions";
import { DocumentError } from "../DocumentError";
import { buildLineErrorKey, LinesEditor, withEmptyLine } from "./LinesEditor";

type ChoiceKey =
  "counterpartyId" | "warehouseId" | "targetWarehouseId" | "cashAccountId" | "priceCategoryId" | "releasedById";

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
  const confirm = useConfirm();
  const config = formConfig(type);
  const [saving, setSaving] = useState<"save" | "post" | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);

  const [initialFormValues] = useState((): DocumentFormValues => {
    const lines = config.lines ? initialValues.lines : [];
    return { ...initialValues, lines: config.lines && !config.basedOnly ? withEmptyLine(lines) : lines };
  });
  const [values, setValues] = useState(initialFormValues);
  /** Error texts by the key of a value, or by the key of a number in a line. */
  const [errors, setErrors] = useState<Record<string, string>>({});

  /** Changes some values. The errors of these values go away until the next check. */
  const update = (patch: Partial<DocumentFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in patch))));
  };

  const updateLines = (lines: FormLine[]) => {
    const changed = new Set(values.lines.filter((line) => !lines.includes(line)).map((line) => line.key));
    setValues((current) => ({ ...current, lines }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !changed.has(key.split(".")[0]))),
    );
  };

  /** Numbers are checked as the server rounds them: a very small one becomes zero there. */
  const findErrors = (): Record<string, string> => {
    const found: Record<string, string> = {};

    for (const key of requiredValueKeys(type)) {
      if (!values[key]) {
        found[key] = tv("required");
      }
    }
    if (values.targetWarehouseId && values.targetWarehouseId === values.warehouseId) {
      found.targetWarehouseId = t("sameWarehouse");
    }
    if (config.fields.includes("total") && values.total) {
      if (!isDecimal(values.total)) {
        found.total = tv("invalidNumber");
      } else if (!toDecimal(toMoney(values.total)).gt(0)) {
        found.total = tv("positiveNumber");
      }
    }

    for (const line of values.lines) {
      if (!line.productId) {
        continue;
      }

      if (!isDecimal(line.quantity)) {
        found[buildLineErrorKey(line, "quantity")] = tv("invalidNumber");
      } else if (!toDecimal(toQuantity(line.quantity)).gt(0)) {
        found[buildLineErrorKey(line, "quantity")] = tv("positiveNumber");
      }
      if (config.lines !== "none" && !isDecimal(line.price)) {
        found[buildLineErrorKey(line, "price")] = tv("invalidNumber");
      }
    }

    return found;
  };

  const submit = async (post: boolean) => {
    const found = findErrors();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }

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
            if (!line.productId) {
              return [];
            }

            const { productId, quantity, price } = line;
            if (config.lines === "none") {
              return { productId, quantity };
            }
            return config.lines === "cost" ? { productId, quantity, unitCost: price } : { productId, quantity, price };
          }),
        },
        { documentId: saved?.id, post },
      );

      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(t(post ? "savedAndPosted" : "saved"));
      router.push(documentHref(result.id, back));
      /** The hidden page keeps the form, so "Back" must not show a filled form that saves a copy. */
      if (!saved) {
        setValues(initialFormValues);
      }
    } catch {
      toast.error(te("unexpected"));
    } finally {
      setSaving(null);
    }
  };

  /** Lines keep their prices when the category changes, so the user confirms the change first. */
  const changePriceCategory = (priceCategoryId: string | null) => {
    const apply = () => update({ priceCategoryId });
    const hasProducts = values.lines.some((line) => line.productId);

    if (!hasProducts || priceCategoryId === values.priceCategoryId) {
      apply();
      return;
    }
    confirm({
      title: t("priceCategoryTitle"),
      text: t("priceCategoryText"),
      confirmLabel: t("priceCategoryConfirm"),
      cancelLabel: t("cancel"),
      onConfirm: apply,
    });
  };

  const findCounterparty = (counterpartyId: string | null) =>
    options.counterparties.find((counterparty) => counterparty.id === counterpartyId);

  /** The day a sale is due: its date plus the credit days of the customer. */
  const calculateDueDate = (creditDays: number | null | undefined, date: string | null) =>
    creditDays && date ? addDays(date.slice(0, 10), creditDays) : null;

  /** A sale to a customer with credit days moves its due date together with its date. */
  const onDateChange = (date: string | null) => {
    const creditDays = findCounterparty(values.counterpartyId)?.creditDays;

    update(type === "sale" && creditDays ? { date, paymentDueDate: calculateDueDate(creditDays, date) } : { date });
  };

  /** The document takes the price category of its counterparty. A sale also takes the credit days. */
  const onCounterpartyChange = (counterpartyId: string | null) => {
    const customer = findCounterparty(counterpartyId);

    update(
      type === "sale"
        ? { counterpartyId, paymentDueDate: calculateDueDate(customer?.creditDays, values.date) }
        : { counterpartyId },
    );

    const priceCategoryId =
      config.counterpartyRole === "customer" ? customer?.customerPriceCategoryId : customer?.supplierPriceCategoryId;
    if (priceCategoryId && config.fields.includes("priceCategory")) {
      changePriceCategory(priceCategoryId);
    }
  };

  /** Hidden records are offered only when the document already uses them. */
  const getChoices = (items: FormOption[], key: keyof DocumentFormValues) =>
    items
      .filter((item) => !item.hidden || item.id === initialValues[key])
      .map((item) => ({ value: item.id, label: item.name }));

  const role = config.counterpartyRole ?? "any";
  const ofRole = options.counterparties.filter(
    (counterparty) => role === "any" || (role === "customer" ? counterparty.isCustomer : counterparty.isSupplier),
  );

  /** The value, the change handler and the error of a field with one choice. */
  const bindChoice = (key: ChoiceKey, items: FormOption[]) => ({
    options: getChoices(items, key),
    value: values[key],
    onChange: (value: string | null) => update({ [key]: value }),
    error: errors[key],
  });

  const fieldInput: Record<FormField, ReactNode> = {
    counterparty: (
      <SelectField
        label={tf(role === "any" ? "counterparty" : role)}
        {...bindChoice("counterpartyId", ofRole)}
        onChange={onCounterpartyChange}
        searchable
        required
        limit={100}
        disabled={base !== null}
      />
    ),
    warehouse: (
      <SelectField
        label={tf(config.fields.includes("targetWarehouse") ? "fromWarehouse" : "warehouse")}
        {...bindChoice("warehouseId", options.warehouses)}
        required
      />
    ),
    targetWarehouse: (
      <SelectField label={tf("toWarehouse")} {...bindChoice("targetWarehouseId", options.warehouses)} required />
    ),
    cashAccount: (
      <SelectField label={tf("cashAccount")} {...bindChoice("cashAccountId", options.cashAccounts)} required />
    ),
    priceCategory: (
      <SelectField
        label={tf("priceCategory")}
        {...bindChoice("priceCategoryId", options.priceCategories)}
        onChange={changePriceCategory}
        clearable
      />
    ),
    releasedBy: <SelectField label={tf("releasedBy")} {...bindChoice("releasedById", options.employees)} clearable />,
    paymentDueDate: (
      <DateField
        label={tf("paymentDueDate")}
        value={values.paymentDueDate}
        onChange={(paymentDueDate) => update({ paymentDueDate })}
        clearable
      />
    ),
    externalNumber: (
      <TextField
        label={tf("externalNumber")}
        value={values.externalNumber}
        onChange={(externalNumber) => update({ externalNumber })}
      />
    ),
    total: (
      <TextField
        label={t("total")}
        inputMode="decimal"
        align="right"
        required
        value={values.total}
        onChange={(total) => update({ total: toDecimalText(total) })}
        error={errors.total}
      />
    ),
  };

  const { sign } = config;
  const posted = saved?.status === "posted";
  const busy = saving !== null;

  return (
    <>
      <div className="flex items-start gap-3">
        <DocumentTypeIcon type={type} size="lg" />
        <h1 className="flex min-h-10 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xl leading-tight font-semibold tracking-tight md:text-[1.375rem]">
          <span>
            {saved
              ? tdoc("title", { type: td(`types.${type}`), number: saved.number })
              : t("newTitle", { type: td(`types.${type}`) })}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon-xs" aria-label={td("helpLabel")} className="ml-1.5 align-middle">
                  <CircleHelp />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 text-sm font-normal tracking-normal text-pretty">
                {td(`help.${type}`)}
              </PopoverContent>
            </Popover>
          </span>
          {saved && <DocumentStatusBadge type={type} status={saved.status} />}
        </h1>
      </div>

      <div className="flex flex-col gap-4 md:rounded-xl md:border md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DateTimeField label={t("date")} placeholder={t("noDate")} value={values.date} onChange={onDateChange} />
          {sign && (
            <Field label={t(`sign.${sign}.label`)}>
              {({ id }) => (
                <Segmented
                  id={id}
                  fullWidth
                  value={values.negative ? "negative" : "positive"}
                  onChange={(chosen) => update({ negative: chosen === "negative" })}
                  options={[
                    { value: "positive", label: t(`sign.${sign}.positive`) },
                    { value: "negative", label: t(`sign.${sign}.negative`) },
                  ]}
                />
              )}
            </Field>
          )}
          {config.fields.map((field) => (
            <div key={field} className="min-w-0">
              {fieldInput[field]}
            </div>
          ))}
        </div>

        {base && (
          <p className="text-sm">
            <span className="text-muted-foreground">{t("base")}: </span>
            <TextLink href={documentHref(base.id, back)}>
              {td(`types.${base.type}`)} № {base.number}
            </TextLink>
          </p>
        )}

        <TextareaField
          label={t("comment")}
          rows={1}
          value={values.comment}
          onChange={(comment) => update({ comment })}
        />
      </div>

      {config.lines && (
        <LinesEditor
          lines={values.lines}
          errors={errors}
          onChange={updateLines}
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

      <div className="sticky bottom-[calc(var(--tabbar-height)+0.5rem)] z-20 flex items-center gap-2 rounded-2xl border bg-popover/90 p-2 shadow-lg backdrop-blur-lg md:bottom-4 md:justify-end">
        <LinkButton href={cancelHref} variant="ghost" className="max-md:hidden">
          {t("cancel")}
        </LinkButton>
        <LinkButton href={cancelHref} variant="ghost" size="icon" aria-label={t("cancel")} className="md:hidden">
          <X />
        </LinkButton>
        <Hint label={t("dateNeeded")} disabled={!posted || values.date !== null}>
          <span className="flex max-md:flex-1">
            <Button
              variant={posted ? "default" : "outline"}
              loading={saving === "save"}
              disabled={busy || (posted && !values.date)}
              onClick={() => submit(false)}
              className="max-md:flex-1"
            >
              {t("save")}
            </Button>
          </span>
        </Hint>
        {!posted && (
          <Hint label={t("dateNeeded")} disabled={values.date !== null}>
            <span className="flex max-md:flex-1">
              <Button
                loading={saving === "post"}
                disabled={busy || !values.date}
                onClick={() => submit(true)}
                className="max-md:flex-1"
              >
                {t("saveAndPost")}
              </Button>
            </span>
          </Hint>
        )}
      </div>
    </>
  );
}
