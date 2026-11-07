import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/AuthCard";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");

  return (
    <AuthCard title={t("forgotPasswordTitle")}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
