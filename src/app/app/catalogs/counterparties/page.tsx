import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { requireOrganization } from "@/lib/session";
import { listCounterparties } from "@/server/catalogs";
import { CounterpartiesTable } from "./CounterpartiesTable";

export default async function CounterpartiesPage() {
  const { organizationId } = await requireOrganization();
  const [t, rows] = await Promise.all([
    getTranslations("catalogs.counterparties"),
    withOrganization(organizationId, listCounterparties),
  ]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      <CounterpartiesTable rows={rows} />
    </Stack>
  );
}
