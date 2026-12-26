import { SettingsSectionContent } from "../sections";

/** The window renders only in the browser, so the server cannot check that it opens at once. */
export const instant = false;

export default async function SettingsSectionPage({ params }: PageProps<"/app/settings/[section]">) {
  const { section } = await params;
  return <SettingsSectionContent section={section} />;
}
