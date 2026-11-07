import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";
import { StatusScreen } from "@/components/StatusScreen";

export default async function NotFound() {
  const t = await getTranslations("errors");

  return (
    <StatusScreen
      code="404"
      message={t("notFound")}
      actions={
        <LinkButton href="/" variant="default">
          {t("home")}
        </LinkButton>
      }
    />
  );
}
