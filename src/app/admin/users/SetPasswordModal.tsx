"use client";

import { Button, Group, Modal, PasswordInput, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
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
  const form = useForm<SetPasswordInput>({
    initialValues: { newPassword: "" },
    validate: translatedResolver(setPasswordSchema, tv),
  });

  const close = () => {
    form.reset();
    onClose();
  };

  const submit = form.onSubmit(async ({ newPassword }) => {
    if (!user) return;
    const { error } = await authClient.admin.setUserPassword({ userId: user.id, newPassword });
    if (error) {
      notifications.show({ color: "red", message: ta("unknownError") });
      return;
    }
    notifications.show({ color: "green", message: t("users.passwordSaved") });
    close();
  });

  return (
    <Modal opened={user !== null} onClose={close} title={`${t("users.setPassword")}: ${user?.name ?? ""}`}>
      <form onSubmit={submit}>
        <Stack>
          <PasswordInput
            label={ta("newPassword")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
            {...form.getInputProps("newPassword")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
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
