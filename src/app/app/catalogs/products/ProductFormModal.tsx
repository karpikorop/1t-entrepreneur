"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormSelectField, FormTextareaField, FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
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

  const { control, handleSubmit, setError, formState } = useForm<ProductFormValues>({
    defaultValues: {
      name: product?.name ?? "",
      fullName: product?.fullName ?? "",
      unitId: product?.unitId ?? units.find((unit) => unit.isDefault)?.id ?? "",
      comment: product?.comment ?? "",
      prices: initialPrices,
    },
    resolver: translatedResolver(productFormSchema, tv),
  });

  const isEdit = mode === "edit";

  const submit = handleSubmit(async (values) => {
    if (isEdit) {
      /** The price history has no "no price" record, so an existing price cannot become empty. */
      const cleared = Object.keys(initialPrices).filter((id) => initialPrices[id] && !values.prices[id].trim());
      cleared.forEach((id) => setError(`prices.${id}`, { message: t("products.priceRequired") }));
      if (cleared.length > 0) {
        return;
      }
    }

    /** An edit sends only the prices that the user changed, so the history gets no equal rows. */
    const prices = isEdit
      ? Object.fromEntries(Object.entries(values.prices).filter(([id, price]) => price !== initialPrices[id]))
      : values.prices;

    try {
      const result = await saveProductAction({ ...values, prices }, isEdit ? product?.id : undefined);
      if (!result.ok) {
        toast.error(t("saveFailed"));
        return;
      }

      toast.success(t(isEdit ? "products.saved" : "products.created"));
      onClose();
    } catch {
      toast.error(t("saveFailed"));
    }
  });

  return (
    <FormDialog open onClose={onClose} title={t(isEdit ? "products.editTitle" : "products.newTitle")} size="lg">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormTextField
          control={control}
          name="name"
          label={t("products.name")}
          placeholder={tp("productName")}
          required
        />
        <FormTextField
          control={control}
          name="fullName"
          label={t("products.fullName")}
          placeholder={tp("productFullName")}
        />
        <FormSelectField
          control={control}
          name="unitId"
          emptyValue=""
          label={t("products.unitFull")}
          placeholder={tp("unit")}
          required
          options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
        />
        <FormTextareaField
          control={control}
          name="comment"
          label={t("products.comment")}
          placeholder={tp("comment")}
          rows={2}
        />

        <fieldset className="mt-1 flex flex-col gap-3 border-t pt-4">
          <legend className="float-left text-sm font-semibold">{t("products.prices")}</legend>
          <div className="grid grid-cols-2 gap-4">
            {categories.map((category) => (
              <FormTextField
                key={category.id}
                control={control}
                name={`prices.${category.id}`}
                label={category.name}
                placeholder={tp("price")}
                inputMode="decimal"
                align="right"
              />
            ))}
          </div>
          {isEdit && <p className="text-xs text-muted-foreground">{t("products.pricesHint")}</p>}
        </fieldset>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={formState.isSubmitting}>
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </FormDialog>
  );
}
