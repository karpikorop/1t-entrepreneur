import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/session";
import { listUsers } from "../queries";
import { UsersTable } from "./UsersTable";

export default async function UsersPage() {
  const session = await requireAdmin();
  const [t, rows] = await Promise.all([getTranslations("admin.users"), listUsers()]);

  return (
    <div className="page-fill">
      <PageHeader title={t("title")} note={rows.length} />
      <UsersTable rows={rows} currentUserId={session.user.id} />
    </div>
  );
}
