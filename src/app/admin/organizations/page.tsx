import { Group, Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { listOrganizations } from "../queries";
import { CreateOrganizationButton } from "./CreateOrganizationButton";
import { OrganizationsTable } from "./OrganizationsTable";

export default async function OrganizationsPage() {
  await requireAdmin();
  const [t, rows] = await Promise.all([getTranslations("admin.organizations"), listOrganizations()]);

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>{t("title")}</Title>
        <CreateOrganizationButton />
      </Group>
      <OrganizationsTable rows={rows} />
    </Stack>
  );
}
