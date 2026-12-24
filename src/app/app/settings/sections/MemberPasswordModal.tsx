"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormPasswordField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
import { translatedResolver } from "@/lib/form";
import { passwordField } from "@/lib/validation";
import type { MemberRow } from "@/server/members";
import { setMemberPasswordAction } from "../actions";
import { useSettingsAction } from "../useSettingsAction";

const passwordSchema = z.object({ password: passwordField });
type PasswordValues = z.infer<typeof passwordSchema>;

interface MemberPasswordModalProps {
  member: MemberRow | null;
  onClose: () => void;
}

export function MemberPasswordModal({ member, onClose }: MemberPasswordModalProps) {
  const t = useTranslations("cabinet.settings");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const run = useSettingsAction();
  const { control, handleSubmit, reset, formState } = useForm<PasswordValues>({
    defaultValues: { password: "" },
    resolver: translatedResolver(passwordSchema, tv),
  });

  const close = () => {
    reset();
    onClose();
  };

  const submit = handleSubmit(async ({ password }) => {
    if (!member) {
      return;
    }
    const result = await run(
      () => setMemberPasswordAction({ userId: member.userId, password }),
      t("users.passwordSaved"),
    );
    if (result?.ok) {
      close();
    }
  });

  return (
    <FormDialog
      open={member !== null}
      onClose={close}
      title={t("users.newPasswordTitle", { name: member?.name ?? "" })}
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormPasswordField
          control={control}
          name="password"
          label={t("users.password")}
          description={t("users.newPasswordHint")}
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
  );
}
