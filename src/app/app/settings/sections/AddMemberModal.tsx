"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormPasswordField, FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
import { translatedResolver } from "@/lib/form";
import { addMemberAction } from "../actions";
import { memberSchema, type MemberValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

interface AddMemberModalProps {
  opened: boolean;
  onClose: () => void;
}

export function AddMemberModal({ opened, onClose }: AddMemberModalProps) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const run = useSettingsAction();
  const { control, handleSubmit, reset, setError, formState } = useForm<MemberValues>({
    defaultValues: { name: "", email: "", password: "" },
    resolver: translatedResolver(memberSchema, tv),
  });

  const close = () => {
    reset();
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    const result = await run(() => addMemberAction(values), t("users.added"));
    if (result?.ok) {
      close();
    } else if (result?.error === "emailTaken") {
      setError("email", { message: t("users.emailTaken") });
    }
  });

  return (
    <FormDialog open={opened} onClose={close} title={t("users.add")}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormTextField control={control} name="name" label={t("name")} placeholder={tp("personName")} />
        <FormTextField control={control} name="email" label={ta("email")} placeholder={tp("email")} type="email" />
        <FormPasswordField
          control={control}
          name="password"
          label={t("users.password")}
          description={t("users.passwordHint")}
          placeholder={tp("newPassword")}
          autoComplete="new-password"
        />
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={formState.isSubmitting}>
            {t("users.add")}
          </Button>
        </DialogFooter>
      </form>
    </FormDialog>
  );
}
