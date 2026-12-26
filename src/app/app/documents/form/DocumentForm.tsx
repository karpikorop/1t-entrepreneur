"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { DocumentTitle } from "@/components/DocumentTitle";
import { FormTextareaField } from "@/components/form/FormFields";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import type { DocumentStatus } from "@/db/schema";
import { fromLocalDateTime } from "@/lib/dates";
import { type DocumentFormValues, type FormDocumentType, formConfig } from "@/lib/document-form";
import { documentHref } from "@/lib/document-sections";
import { translatedResolver } from "@/lib/form";
import type { DocumentActionError } from "@/server/document-errors";
import type { BaseDocument, DocumentFormOptions } from "@/server/document-form";
import { saveDocumentAction, searchProductsAction } from "../actions";
import { DocumentError } from "../DocumentError";
import { FormActions } from "./FormActions";
import { buildDocumentFormSchema, buildDocumentInput, emptyLine } from "./form-values";
import { HeaderFields } from "./HeaderFields";
import { LinesEditor } from "./LinesEditor";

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

/** The lines that the form starts with. An empty one at the end takes the next product. */
function getInitialLines(type: FormDocumentType, { lines }: DocumentFormValues): DocumentFormValues["lines"] {
  const config = formConfig(type);
  if (!config.lines) {
    return [];
  }
  return config.basedOnly ? lines : [...lines, emptyLine];
}

export function DocumentForm({ type, saved, initialValues, options, base, back, cancelHref }: DocumentFormProps) {
  const t = useTranslations("documentForm");
  const td = useTranslations("documents");
  const tv = useTranslations("validation");
  const te = useTranslations("errors");
  const timeZone = useTimeZone();
  const router = useRouter();
  const [saving, setSaving] = useState<"save" | "post" | null>(null);
  const [error, setError] = useState<DocumentActionError | null>(null);

  const form = useForm<DocumentFormValues>({
    defaultValues: { ...initialValues, lines: getInitialLines(type, initialValues) },
    resolver: translatedResolver(buildDocumentFormSchema(type), tv),
  });
  const { control, getValues, handleSubmit, reset } = form;
  const date = useWatch({ control, name: "date" });
  const { lines, basedOnly = false } = formConfig(type);

  const saveValues = async (values: DocumentFormValues, post: boolean) => {
    setSaving(post ? "post" : "save");
    setError(null);

    try {
      const input = buildDocumentInput(type, values, timeZone);
      const result = await saveDocumentAction(input, { documentId: saved?.id, post });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      toast.success(t(post ? "savedAndPosted" : "saved"));
      router.push(documentHref(result.id, back));
      /** The hidden page keeps the form, so "Back" must not show a filled form that saves a copy. */
      if (!saved) {
        reset();
      }
    } catch {
      toast.error(te("unexpected"));
    } finally {
      setSaving(null);
    }
  };

  const searchProducts = (query: string) => {
    const values = getValues();

    return searchProductsAction({
      query,
      warehouseId: values.warehouseId,
      priceCategoryId: values.priceCategoryId,
      date: values.date ? fromLocalDateTime(values.date, timeZone) : null,
      documentId: saved?.id ?? null,
    });
  };

  return (
    <>
      <DocumentTitle type={type} saved={saved} hasHelp />

      <div className="flex flex-col gap-4 md:rounded-xl md:border md:p-5">
        <HeaderFields type={type} form={form} options={options} hasBase={base !== null} />

        {base && (
          <p className="text-sm">
            <span className="text-muted-foreground">{t("base")}: </span>
            <TextLink href={documentHref(base.id, back)}>
              {td(`types.${base.type}`)} № {base.number}
            </TextLink>
          </p>
        )}

        <FormTextareaField control={control} name="comment" label={t("comment")} rows={1} />
      </div>

      {lines && <LinesEditor form={form} value={lines} fixed={basedOnly} searchProducts={searchProducts} />}

      {error && <DocumentError error={error} />}

      <FormActions
        isPosted={saved?.status === "posted"}
        hasDate={date !== null}
        saving={saving}
        cancelHref={cancelHref}
        onSave={(post) => void handleSubmit((values) => saveValues(values, post))()}
      />
    </>
  );
}
