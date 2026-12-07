import { redirect } from "next/navigation";
import { settingsPath } from "@/lib/settings-sections";

export default function SettingsIndexPage() {
  redirect(settingsPath("profile"));
}
