"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormPasswordField, FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
import { translatedResolver } from "@/lib/form";
import { createOrganizationAction } from "../actions";
import { type CreateOrganizationInput, createOrganizationSchema } from "../schemas";

export function CreateOrganizationButton() {
  const t = useTranslations("admin");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const [open, setOpen] = useState(false);
  const { control, handleSubmit, reset, setError, formState } = useForm<CreateOrganizationInput>({
    defaultValues: { organizationName: "", ownerName: "", email: "", password: "" },
    resolver: translatedResolver(createOrganizationSchema, tv),
  });

  const close = () => {
    setOpen(false);
    reset();
  };

  const submit = handleSubmit(async (values) => {
    try {
      const result = await createOrganizationAction(values);
      if (!result.ok) {
        if (result.error === "emailTaken") {
          setError("email", { message: t("organizations.emailTaken") });
        }
        return;
      }
      toast.success(t("organizations.created"));
      close();
    } catch {
      toast.error(ta("unknownError"));
    }
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus />
        {t("organizations.create")}
      </Button>
      <FormDialog open={open} onClose={close} title={t("organizations.create")}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <FormTextField
            control={control}
            name="organizationName"
            label={t("organizations.name")}
            placeholder={tp("organizationName")}
          />
          <p className="mt-1 border-t pt-4 text-sm font-semibold">{t("organizations.ownerSection")}</p>
          <FormTextField
            control={control}
            name="ownerName"
            label={t("organizations.ownerName")}
            placeholder={tp("personName")}
          />
          <FormTextField control={control} name="email" label={ta("email")} placeholder={tp("email")} type="email" />
          <FormPasswordField
            control={control}
            name="password"
            label={ta("password")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
          />
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={formState.isSubmitting}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </FormDialog>
    </>
  );
}
