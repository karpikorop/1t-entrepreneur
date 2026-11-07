import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/session";
import { listUsers } from "../queries";
import { UsersTable } from "./UsersTable";

export default async function UsersPage() {
  const session = await requireAdmin();
  const [t, rows] = await Promise.all([getTranslations("admin.users"), listUsers()]);

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      <UsersTable rows={rows} currentUserId={session.user.id} />
    </Stack>
  );
}
