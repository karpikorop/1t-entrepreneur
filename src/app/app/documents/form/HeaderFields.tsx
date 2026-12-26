"use client";

import { useTranslations } from "next-intl";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useConfirm } from "@/components/ConfirmProvider";
import { DateField, DateTimeField } from "@/components/form/DateField";
import { Field } from "@/components/form/Field";
import { FormSelectField, FormTextField } from "@/components/form/FormFields";
import { SelectField } from "@/components/form/SelectField";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { addDays } from "@/lib/dates";
import { type DocumentFormValues, type FormDocumentType, type FormField, formConfig } from "@/lib/document-form";
import { toDecimalText } from "@/lib/numbers";
import type { DocumentFormOptions, FormOption } from "@/server/document-form";

type ChoiceKey =
  "counterpartyId" | "warehouseId" | "targetWarehouseId" | "cashAccountId" | "priceCategoryId" | "releasedById";

interface HeaderFieldsProps {
  type: FormDocumentType;
  form: UseFormReturn<DocumentFormValues>;
  options: DocumentFormOptions;
  /** The counterparty comes from the base document. */
  hasBase: boolean;
}

/** The fields over the lines of a document. The document type decides which fields it has. */
export function HeaderFields({ type, form, options, hasBase }: HeaderFieldsProps) {
  const t = useTranslations("documentForm");
  const tf = useTranslations("document.fields");
  const confirm = useConfirm();
  const { control, getValues, setValue, formState } = form;
  const { fields, sign, counterpartyRole = "any" } = formConfig(type);

  /** A hidden record is offered only when the document already uses it. */
  const bindChoice = (name: ChoiceKey, items: FormOption[]) => ({
    control,
    name,
    options: items
      .filter((item) => !item.hidden || item.id === formState.defaultValues?.[name])
      .map((item) => ({ value: item.id, label: item.name })),
  });

  const counterparties = options.counterparties.filter(
    ({ isCustomer, isSupplier }) =>
      counterpartyRole === "any" || (counterpartyRole === "customer" ? isCustomer : isSupplier),
  );
  const findCounterparty = (id: string | null) => options.counterparties.find((counterparty) => counterparty.id === id);

  /** Lines keep their prices when the category changes, so the user confirms the change first. */
  const changePriceCategory = (priceCategoryId: string | null) => {
    const apply = () => setValue("priceCategoryId", priceCategoryId);
    const hasProducts = getValues("lines").some((line) => line.productId);

    if (!hasProducts || priceCategoryId === getValues("priceCategoryId")) {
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

  /** A sale is due on its date plus the credit days of the customer. */
  const updateDueDate = (creditDays: number | null | undefined) => {
    const date = getValues("date");
    setValue("paymentDueDate", creditDays && date ? addDays(date.slice(0, 10), creditDays) : null);
  };

  const onDateChange = () => {
    const creditDays = findCounterparty(getValues("counterpartyId"))?.creditDays;
    if (type === "sale" && creditDays) {
      updateDueDate(creditDays);
    }
  };

  /** The document takes the price category of its counterparty. */
  const onCounterpartyPick = (id: string | null) => {
    const counterparty = findCounterparty(id);
    if (type === "sale") {
      updateDueDate(counterparty?.creditDays);
    }

    const priceCategoryId =
      counterpartyRole === "customer" ? counterparty?.customerPriceCategoryId : counterparty?.supplierPriceCategoryId;
    if (priceCategoryId && fields.includes("priceCategory")) {
      changePriceCategory(priceCategoryId);
    }
  };

  const renderField = (field: FormField) => {
    switch (field) {
      case "counterparty":
        return (
          <FormSelectField
            {...bindChoice("counterpartyId", counterparties)}
            label={tf(counterpartyRole === "any" ? "counterparty" : counterpartyRole)}
            onPick={onCounterpartyPick}
            searchable
            required
            limit={100}
            disabled={hasBase}
          />
        );
      case "warehouse":
        return (
          <FormSelectField
            {...bindChoice("warehouseId", options.warehouses)}
            label={tf(fields.includes("targetWarehouse") ? "fromWarehouse" : "warehouse")}
            required
          />
        );
      case "targetWarehouse":
        return (
          <FormSelectField
            {...bindChoice("targetWarehouseId", options.warehouses)}
            label={tf("toWarehouse")}
            required
          />
        );
      case "cashAccount":
        return (
          <FormSelectField {...bindChoice("cashAccountId", options.cashAccounts)} label={tf("cashAccount")} required />
        );
      case "priceCategory": {
        const { options: choices, name } = bindChoice("priceCategoryId", options.priceCategories);
        return (
          <Controller
            control={control}
            name={name}
            render={({ field: { value } }) => (
              <SelectField
                label={tf("priceCategory")}
                options={choices}
                value={value}
                onChange={changePriceCategory}
                clearable
              />
            )}
          />
        );
      }
      case "releasedBy":
        return (
          <FormSelectField {...bindChoice("releasedById", options.employees)} label={tf("releasedBy")} clearable />
        );
      case "paymentDueDate":
        return (
          <Controller
            control={control}
            name="paymentDueDate"
            render={({ field: { value, onChange } }) => (
              <DateField label={tf("paymentDueDate")} value={value} onChange={onChange} clearable />
            )}
          />
        );
      case "externalNumber":
        return <FormTextField control={control} name="externalNumber" label={tf("externalNumber")} />;
      case "total":
        return (
          <FormTextField
            control={control}
            name="total"
            label={t("total")}
            format={toDecimalText}
            inputMode="decimal"
            align="right"
            required
          />
        );
    }
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Controller
        control={control}
        name="date"
        render={({ field: { value, onChange } }) => (
          <DateTimeField
            label={t("date")}
            placeholder={t("noDate")}
            value={value}
            onChange={(date) => {
              onChange(date);
              onDateChange();
            }}
          />
        )}
      />
      {sign && (
        <Controller
          control={control}
          name="negative"
          render={({ field: { value, onChange } }) => (
            <Field label={t(`sign.${sign}.label`)}>
              {({ id }) => (
                <ToggleGroup
                  id={id}
                  className="w-full *:flex-1"
                  value={[value ? "negative" : "positive"]}
                  onValueChange={([chosen]) => chosen && onChange(chosen === "negative")}
                >
                  <ToggleGroupItem value="positive">{t(`sign.${sign}.positive`)}</ToggleGroupItem>
                  <ToggleGroupItem value="negative">{t(`sign.${sign}.negative`)}</ToggleGroupItem>
                </ToggleGroup>
              )}
            </Field>
          )}
        />
      )}
      {fields.map((field) => (
        <div key={field} className="min-w-0">
          {renderField(field)}
        </div>
      ))}
    </div>
  );
}
