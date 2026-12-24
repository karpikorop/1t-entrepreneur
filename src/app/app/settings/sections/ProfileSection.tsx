import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import type { SectionProps } from "../sections";
import { ChangeEmailForm } from "./ChangeEmailForm";
import { ProfileForm } from "./ProfileForm";

export async function ProfileSection({ session, isOwner }: SectionProps) {
  const t = await getTranslations("cabinet.settings");

  return (
    <div className="flex flex-col gap-6 *:not-last:border-b *:not-last:pb-6">
      <ProfileForm name={session.user.name} />
      <ChangeEmailForm currentEmail={session.user.email} />
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">{t("role")}</p>
          <p className="text-xs text-muted-foreground">{t("roleHint")}</p>
        </div>
        <Badge variant="blue">{t(isOwner ? "roles.owner" : "roles.user")}</Badge>
      </div>
    </div>
  );
}
