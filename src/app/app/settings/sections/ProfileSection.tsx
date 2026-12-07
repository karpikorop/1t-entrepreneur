import { Badge, Divider, Group, Stack, Text } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import type { SectionProps } from "../sections";
import { ChangeEmailForm } from "./ChangeEmailForm";
import { ProfileForm } from "./ProfileForm";

export async function ProfileSection({ session, isOwner }: SectionProps) {
  const t = await getTranslations("cabinet.settings");

  return (
    <Stack gap="lg">
      <ProfileForm name={session.user.name} />
      <Divider />
      <ChangeEmailForm currentEmail={session.user.email} />
      <Divider />
      <Group justify="space-between" wrap="nowrap">
        <div>
          <Text size="sm">{t("role")}</Text>
          <Text size="xs" c="dimmed">
            {t("roleHint")}
          </Text>
        </div>
        <Badge variant="light" size="lg">
          {isOwner ? t("roles.owner") : t("roles.user")}
        </Badge>
      </Group>
    </Stack>
  );
}
