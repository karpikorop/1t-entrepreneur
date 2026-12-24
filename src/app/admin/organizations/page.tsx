import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/session";
import { listOrganizations } from "../queries";
import { CreateOrganizationButton } from "./CreateOrganizationButton";
import { OrganizationsTable } from "./OrganizationsTable";

export default async function OrganizationsPage() {
  await requireAdmin();
  const [t, rows] = await Promise.all([getTranslations("admin.organizations"), listOrganizations()]);

  return (
    <div className="page-fill">
      <PageHeader title={t("title")} note={rows.length}>
        <CreateOrganizationButton />
      </PageHeader>
      <OrganizationsTable rows={rows} />
    </div>
  );
}
