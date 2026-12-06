"use client";

import { Button, Group, Modal, PasswordInput, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { translatedResolver } from "@/lib/form";
import type { MemberRow } from "@/server/members";
import { passwordField } from "@/lib/validation";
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
  const form = useForm<PasswordValues>({
    initialValues: { password: "" },
    validate: translatedResolver(passwordSchema, tv),
  });

  const close = () => {
    form.reset();
    onClose();
  };

  const submit = form.onSubmit(async ({ password }) => {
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
    <Modal opened={member !== null} onClose={close} title={t("users.newPasswordTitle", { name: member?.name ?? "" })}>
      <form onSubmit={submit}>
        <Stack>
          <PasswordInput
            label={t("users.password")}
            description={t("users.newPasswordHint")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
            {...form.getInputProps("password")}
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
