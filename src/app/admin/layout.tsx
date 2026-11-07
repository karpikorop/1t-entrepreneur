import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageLoader } from "@/components/PageLoader";
import { requireAdmin } from "@/lib/session";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const t = await getTranslations("admin");

  return (
    <AppFrame
      title={t("title")}
      userName={session.user.name}
      navItems={[
        { href: "/admin/organizations", label: t("nav.organizations") },
        { href: "/admin/users", label: t("nav.users") },
      ]}
    >
      {children}
    </AppFrame>
  );
}
