import { SettingsSectionContent } from "../../../settings/sections";

export default async function SettingsModalPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SettingsSectionContent section={section} />;
}
