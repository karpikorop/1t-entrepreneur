import { Alert, Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireOrganization } from "@/lib/session";
import { getOrganizationSettings } from "./queries";

export default async function CabinetHomePage() {
  const { organizationId } = await requireOrganization();
  const [t, settings] = await Promise.all([getTranslations("cabinet.home"), getOrganizationSettings(organizationId)]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      {!settings && (
        <Alert color="yellow" title={t("setupTitle")}>
          {t("setupText")}
        </Alert>
      )}
    </Stack>
  );
}
