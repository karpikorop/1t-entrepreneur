import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireOrganization } from "@/lib/session";
import { AppearanceSettings } from "./AppearanceSettings";
import { ChangeEmailForm } from "./ChangeEmailForm";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function SettingsPage() {
  const { user } = await requireOrganization();
  const t = await getTranslations("cabinet.settings");

  return (
    <Stack maw={480}>
      <Title order={2}>{t("title")}</Title>
      <AppearanceSettings />
      <ChangePasswordForm />
      <ChangeEmailForm currentEmail={user.email} />
    </Stack>
  );
}
