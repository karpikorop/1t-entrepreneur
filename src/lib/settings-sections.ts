/** The sections of the settings window in menu order. The "company" group is for the owner only. */
export const settingsSections = [
  { key: "profile", group: "account" },
  { key: "security", group: "account" },
  { key: "appearance", group: "account" },
  { key: "company", group: "company" },
  { key: "accounting", group: "company" },
  { key: "defaults", group: "company" },
  { key: "users", group: "company" },
] as const;

export type SettingsSection = (typeof settingsSections)[number];
export type SettingsSectionKey = SettingsSection["key"];
export type SettingsGroup = SettingsSection["group"];

export const settingsGroups: readonly SettingsGroup[] = ["account", "company"];

export const SETTINGS_PATH = "/app/settings";

export const settingsPath = (key: SettingsSectionKey): string => `${SETTINGS_PATH}/${key}`;

export function findSettingsSection(key: string): SettingsSection | undefined {
  return settingsSections.find((section) => section.key === key);
}

/** Only the "account" group is open to a user who is not the owner. */
export function canOpenSettingsSection(section: SettingsSection, isOwner: boolean): boolean {
  return isOwner || section.group === "account";
}

export function visibleSettingsSections(isOwner: boolean): SettingsSection[] {
  return settingsSections.filter((section) => canOpenSettingsSection(section, isOwner));
}
