import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { canOpenSettingsSection, findSettingsSection, type SettingsSectionKey } from "@/lib/settings-sections";
import { isOrganizationOwner, type OrganizationSession, requireOrganization } from "@/lib/session";
import { AccountingSection } from "./sections/AccountingSection";
import { AppearanceSettings } from "./sections/AppearanceSettings";
import { CompanySection } from "./sections/CompanySection";
import { DefaultsSection } from "./sections/DefaultsSection";
import { ProfileSection } from "./sections/ProfileSection";
import { SecuritySection } from "./sections/SecuritySection";
import { UsersSection } from "./sections/UsersSection";

export interface SectionProps {
  session: OrganizationSession;
  isOwner: boolean;
}

const sections: Record<SettingsSectionKey, (props: SectionProps) => ReactNode | Promise<ReactNode>> = {
  profile: ProfileSection,
  security: SecuritySection,
  appearance: AppearanceSettings,
  company: CompanySection,
  accounting: AccountingSection,
  defaults: DefaultsSection,
  users: UsersSection,
};

/** The content of one settings section. A section of the owner does not exist for other users. */
export async function SettingsSectionContent({ section }: { section: string }) {
  const found = findSettingsSection(section);
  if (!found) {
    notFound();
  }

  const session = await requireOrganization();
  const isOwner = await isOrganizationOwner(session.user.id, session.organizationId);
  if (!canOpenSettingsSection(found, isOwner)) {
    notFound();
  }

  const Section = sections[found.key];
  return <Section session={session} isOwner={isOwner} />;
}
