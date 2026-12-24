"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormPasswordField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import type { UserRow } from "../queries";
import { type SetPasswordInput, setPasswordSchema } from "../schemas";

interface SetPasswordModalProps {
  user: UserRow | null;
  onClose: () => void;
}

export function SetPasswordModal({ user, onClose }: SetPasswordModalProps) {
  const t = useTranslations("admin");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const { control, handleSubmit, reset, formState } = useForm<SetPasswordInput>({
    defaultValues: { newPassword: "" },
    resolver: translatedResolver(setPasswordSchema, tv),
  });

  const close = () => {
    reset();
    onClose();
  };

  const submit = handleSubmit(async ({ newPassword }) => {
    if (!user) {
      return;
    }
    const { error } = await authClient.admin.setUserPassword({ userId: user.id, newPassword });
    if (error) {
      toast.error(ta("unknownError"));
      return;
    }
    toast.success(t("users.passwordSaved"));
    close();
  });

  return (
    <FormDialog open={user !== null} onClose={close} title={`${t("users.setPassword")}: ${user?.name ?? ""}`}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormPasswordField
          control={control}
          name="newPassword"
          label={ta("newPassword")}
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
