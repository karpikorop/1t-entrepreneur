import type { ReactNode } from "react";
import { isOrganizationOwner, requireOrganization } from "@/lib/session";
import { SettingsModal } from "../../settings/SettingsShell";

export default async function SettingsModalLayout({ children }: { children: ReactNode }) {
  const { user, organizationId } = await requireOrganization();
  const isOwner = await isOrganizationOwner(user.id, organizationId);

  return <SettingsModal isOwner={isOwner}>{children}</SettingsModal>;
}
