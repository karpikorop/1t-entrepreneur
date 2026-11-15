import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { requireOrganization } from "@/lib/session";
import { listLookups } from "@/server/catalogs";
import { OtherCatalogs } from "./OtherCatalogs";

export default async function OtherCatalogsPage() {
  const { organizationId } = await requireOrganization();
  const [t, lookups] = await Promise.all([
    getTranslations("catalogs.other"),
    withOrganization(organizationId, listLookups),
  ]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      <OtherCatalogs lookups={lookups} />
    </Stack>
  );
}
