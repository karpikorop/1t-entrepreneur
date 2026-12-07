import { isOrganizationOwner, requireOrganization } from "@/lib/session";
import { SettingsModal } from "./SettingsShell";

export default async function SettingsLayout({ children }: LayoutProps<"/app/settings">) {
  const { user, organizationId } = await requireOrganization();
  const isOwner = await isOrganizationOwner(user.id, organizationId);

  return (
    <SettingsModal isOwner={isOwner} standalone>
      {children}
    </SettingsModal>
  );
}
