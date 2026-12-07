import { Alert, Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";
import { isOrganizationOwner, requireOrganization } from "@/lib/session";
import { settingsPath } from "@/lib/settings-sections";
import { getOrganizationSettings } from "./queries";

export default async function CabinetHomePage() {
  const { user, organizationId } = await requireOrganization();
  const [t, settings, isOwner] = await Promise.all([
    getTranslations("cabinet.home"),
    getOrganizationSettings(organizationId),
    isOrganizationOwner(user.id, organizationId),
  ]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      {!settings && (
        <Alert color="yellow" title={t("setupTitle")}>
          <Stack align="flex-start" gap="sm">
            {isOwner ? t("setupText") : `${t("setupText")} ${t("setupOwnerText")}`}
            {isOwner && (
              <LinkButton href={settingsPath("accounting")} variant="light" color="yellow">
                {t("setupOpen")}
              </LinkButton>
            )}
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}
