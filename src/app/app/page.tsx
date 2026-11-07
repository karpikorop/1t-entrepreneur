import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireTenant } from "@/lib/session";

export default async function CabinetHomePage() {
  await requireTenant();
  const t = await getTranslations("cabinet.home");

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
    </Stack>
  );
}
