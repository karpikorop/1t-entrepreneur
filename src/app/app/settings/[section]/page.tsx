import { SettingsSectionContent } from "../sections";

export default async function SettingsSectionPage({ params }: PageProps<"/app/settings/[section]">) {
  const { section } = await params;
  return <SettingsSectionContent section={section} />;
}
