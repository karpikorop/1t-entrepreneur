import { SettingsSectionContent } from "../../../settings/sections";

/** The window renders only in the browser, so the server cannot check that it opens at once. */
export const instant = false;

export default async function SettingsModalPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <SettingsSectionContent section={section} />;
}
