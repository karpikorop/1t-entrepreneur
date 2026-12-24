import { Building2, Users } from "lucide-react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame, type NavItem } from "@/components/AppFrame";
import { PageLoader } from "@/components/PageLoader";
import { requireAdmin } from "@/lib/session";
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/lib/sidebar";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <AdminFrame>{children}</AdminFrame>
    </Suspense>
  );
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const [t, cookieStore] = await Promise.all([getTranslations("admin"), cookies()]);

  const items: NavItem[] = [
    { href: "/admin/organizations", label: t("nav.organizations"), icon: <Building2 /> },
    { href: "/admin/users", label: t("nav.users"), icon: <Users /> },
  ];

  return (
    <AppFrame
      title={t("title")}
      userName={session.user.name}
      sections={[{ items }]}
      tabs={items}
      defaultCollapsed={isSidebarCollapsed(cookieStore.get(SIDEBAR_COOKIE)?.value)}
    >
      {children}
    </AppFrame>
  );
}
