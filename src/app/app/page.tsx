import { Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireTenant } from "@/lib/session";
import { getOrganizationName } from "./queries";

export default async function CabinetHomePage() {
  const { organizationId } = await requireTenant();
  const [t, organizationName] = await Promise.all([getTranslations("cabinet.home"), getOrganizationName(organizationId)]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      <Text>{organizationName}</Text>
    </Stack>
  );
}
